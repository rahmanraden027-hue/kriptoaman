// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// Phase 26B: adversarial local EVM regression for Phase 26A Slither findings.
// Isolated test-only source. NO transactions to ZEVARYQ mainnet; NO changes to deployed code.
// These tests establish specific exercised properties; they are not an independent audit.

import "../contracts/WZVQ.sol";
import "../contracts/ZVQFactory.sol";
import "../contracts/ZVQPair.sol";
import "../contracts/ZVQRouter.sol";
import "./MockToken.sol";

interface Vm26B {
    function deal(address who, uint256 amount) external;
    function prank(address who) external;
}

contract NativeRejector26B {
    receive() external payable {
        revert("REJECT_NATIVE");
    }
}

contract WithdrawReentry26B {
    WZVQ public immutable wrapper;
    bool public attempted;
    bool public innerSucceeded;

    constructor(WZVQ target) {
        wrapper = target;
    }

    function run() external payable {
        wrapper.deposit{value: msg.value}();
        wrapper.withdraw(msg.value);
    }

    receive() external payable {
        if (!attempted) {
            attempted = true;
            (bool ok,) = address(wrapper).call(
                abi.encodeWithSelector(wrapper.withdraw.selector, 1 ether)
            );
            innerSucceeded = ok;
        }
    }
}

contract ZVQDEXSlitherTriage26B {
    Vm26B private constant vm = Vm26B(address(uint160(uint256(keccak256("hevm cheat code")))));

    address private constant ALICE = address(0xA11CE);
    address private constant BOB = address(0xB0B);
    uint256 private constant DEADLINE = type(uint256).max;

    WZVQ private wrapper;
    ZVQFactory private factory;
    ZVQRouter private router;
    MockToken private quote;

    function setUp() public {
        wrapper = new WZVQ();
        factory = new ZVQFactory();
        router = new ZVQRouter(address(factory), address(wrapper));
        quote = new MockToken("TEST ONLY Token", "MOCK26");
        quote.mint(ALICE, 1_000_000 ether);
        vm.deal(ALICE, 1_000_000 ether);
        vm.deal(BOB, 1 ether);
        vm.deal(address(this), 100 ether);
        vm.prank(ALICE);
        quote.approve(address(router), type(uint256).max);
    }

    function _seed() internal returns (address pair, uint256 lp) {
        vm.prank(ALICE);
        (,, lp) = router.addLiquidityZVQ{value: 100 ether}(
            address(quote), 100 ether, 100 ether, 100 ether, ALICE, DEADLINE
        );
        pair = factory.getPair(address(quote), address(wrapper));
        require(pair != address(0), "NO_LOCAL_PAIR");
        require(ZVQPair(pair).balanceOf(ALICE) == lp, "LP_NOT_ALLOCATED");
    }

    function testHigh26B_UnapprovedCallerCannotSpendOwnerLP() public {
        (address pair, uint256 lp) = _seed();
        uint256 aliceLP = ZVQPair(pair).balanceOf(ALICE);
        uint256 bobNative = BOB.balance;
        uint256 bobToken = quote.balanceOf(BOB);
        (uint112 r0, uint112 r1,) = ZVQPair(pair).getReserves();

        vm.prank(BOB);
        (bool ok,) = address(router).call(
            abi.encodeWithSelector(
                router.removeLiquidityZVQ.selector,
                address(quote), lp / 2, 0, 0, BOB, DEADLINE
            )
        );

        require(!ok, "UNAUTHORIZED_LP_WITHDRAWAL");
        require(ZVQPair(pair).balanceOf(ALICE) == aliceLP, "ALICE_LP_CHANGED");
        require(BOB.balance == bobNative && quote.balanceOf(BOB) == bobToken, "BOB_GAINED_ASSETS");
        (uint112 n0, uint112 n1,) = ZVQPair(pair).getReserves();
        require(n0 == r0 && n1 == r1, "FAILED_WITHDRAW_CHANGED_RESERVES");
    }

    function testHigh26B_LPOwnerMaySelectThirdPartyRecipient() public {
        (address pair, uint256 lp) = _seed();
        vm.prank(ALICE);
        ZVQPair(pair).approve(address(router), lp / 2);

        uint256 bobNativeBefore = BOB.balance;
        uint256 bobTokenBefore = quote.balanceOf(BOB);
        uint256 aliceLPBefore = ZVQPair(pair).balanceOf(ALICE);
        vm.prank(ALICE);
        (uint256 tokenOut, uint256 zvqOut) =
            router.removeLiquidityZVQ(address(quote), lp / 2, 1, 1, BOB, DEADLINE);

        require(tokenOut > 0 && zvqOut > 0, "NO_OUTPUT");
        require(BOB.balance == bobNativeBefore + zvqOut, "AUTHORIZED_NATIVE_NOT_DELIVERED");
        require(quote.balanceOf(BOB) == bobTokenBefore + tokenOut, "AUTHORIZED_TOKEN_NOT_DELIVERED");
        require(ZVQPair(pair).balanceOf(ALICE) == aliceLPBefore - lp / 2, "OWNER_LP_ACCOUNTING_WRONG");
        require(address(router).balance == 0, "ROUTER_RETAINED_ZVQ");
    }

    function testHigh26B_RejectedRecipientRevertsLPBurnAtomically() public {
        (address pair, uint256 lp) = _seed();
        NativeRejector26B rejector = new NativeRejector26B();
        vm.prank(ALICE);
        ZVQPair(pair).approve(address(router), lp / 2);
        uint256 aliceLP = ZVQPair(pair).balanceOf(ALICE);
        uint256 pairLP = ZVQPair(pair).totalSupply();
        uint256 pairQuote = quote.balanceOf(pair);
        uint256 pairWrapped = wrapper.balanceOf(pair);
        (uint112 r0, uint112 r1,) = ZVQPair(pair).getReserves();

        vm.prank(ALICE);
        (bool ok,) = address(router).call(
            abi.encodeWithSelector(
                router.removeLiquidityZVQ.selector,
                address(quote), lp / 2, 1, 1, address(rejector), DEADLINE
            )
        );
        require(!ok, "REJECTING_RECIPIENT_ACCEPTED");
        require(ZVQPair(pair).balanceOf(ALICE) == aliceLP, "FAILED_BURN_REMOVED_OWNER_LP");
        require(ZVQPair(pair).totalSupply() == pairLP, "FAILED_BURN_CHANGED_SUPPLY");
        require(quote.balanceOf(pair) == pairQuote && wrapper.balanceOf(pair) == pairWrapped, "FAILED_BURN_CHANGED_ASSETS");
        require(quote.balanceOf(address(rejector)) == 0 && address(rejector).balance == 0, "REJECTOR_RECEIVED_ASSETS");
        (uint112 n0, uint112 n1,) = ZVQPair(pair).getReserves();
        require(n0 == r0 && n1 == r1, "FAILED_BURN_CHANGED_RESERVES");
    }

    function testMedium26B_WrapperWithdrawalReentryCannotWithdrawSpentBalance() public {
        WithdrawReentry26B receiver = new WithdrawReentry26B(wrapper);
        receiver.run{value: 3 ether}();
        require(receiver.attempted(), "CALLBACK_NOT_EXERCISED");
        require(!receiver.innerSucceeded(), "DOUBLE_WITHDRAW_SUCCEEDED");
        require(address(receiver).balance == 3 ether, "WRONG_NATIVE_RETURN");
        require(wrapper.totalSupply() == 0, "UNBACKED_WRAPPER_SUPPLY");
        require(address(wrapper).balance == 0, "WRAPPER_RETAINED_NATIVE");
    }

    function testMedium26B_FactoryDuplicatePairStillRejectedAfterInitialization() public {
        address pair = factory.createPair(address(quote), address(wrapper));
        require(pair != address(0), "PAIR_CREATION_FAILED");
        require(factory.allPairsLength() == 1, "UNEXPECTED_PAIR_COUNT");
        require(factory.getPair(address(wrapper), address(quote)) == pair, "PAIR_REVERSE_DRIFT");
        (bool ok,) = address(factory).call(
            abi.encodeWithSelector(factory.createPair.selector, address(wrapper), address(quote))
        );
        require(!ok, "DUPLICATE_PAIR_CREATED");
        require(factory.allPairsLength() == 1, "DUPLICATE_ATTEMPT_CHANGED_FACTORY");
    }

    function testMedium26B_PermissionlessFactoryAcceptsNonContractAssetAddress() public {
        // Expected *risk demonstration*: official UX MUST NOT infer issuer/asset legitimacy
        // just because any address can be added to the on-chain permissionless factory.
        address eoa = address(0x1234);
        address pair = factory.createPair(eoa, address(quote));
        require(pair != address(0), "PUBLIC_FACTORY_BEHAVIOR_CHANGED");
        require(ZVQPair(pair).token0() == (eoa < address(quote) ? eoa : address(quote)), "TOKEN_ORDER_BAD");
        require(factory.allPairsLength() == 1, "PAIR_NOT_RECORDED");
        require(eoa.code.length == 0, "RISK_DEMO_EXPECTS_EOA");
    }

    function testMedium26B_InitialLockedLiquidityIsNotFullyWithdrawable() public {
        (address pair, uint256 ownerLp) = _seed();
        require(ZVQPair(pair).balanceOf(address(0)) == 1000, "LOCKED_MIN_LIQUIDITY_MISSING");
        require(ZVQPair(pair).totalSupply() == ownerLp + 1000, "MINIMUM_LP_ACCOUNTING_WRONG");
        uint256 oldTotal = ZVQPair(pair).totalSupply();
        (bool ok,) = pair.call(abi.encodeWithSelector(ZVQPair.mint.selector, ALICE));
        require(!ok, "ZERO_DEPOSIT_MINTED_LP");
        require(ZVQPair(pair).totalSupply() == oldTotal, "FAILED_MINT_CHANGED_SUPPLY");
    }
}
