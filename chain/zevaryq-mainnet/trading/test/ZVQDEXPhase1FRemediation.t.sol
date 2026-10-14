// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// PHASE 1F: Forkless in-memory demonstration and candidate safety regressions.
// All tokens, ZVQ, pools and balances are local mocks. No mainnet interaction.
// PASS of this suite is NOT an external security audit.
import "../contracts/WZVQ.sol";
import "../contracts/ZVQFactory.sol";
import "../contracts/ZVQPair.sol";
import "../contracts/ZVQRouter.sol";
import "../contracts/ZVQRouterV2Candidate.sol";

interface Vm1F {
    function deal(address who, uint256 newBalance) external;
}

contract MockTaxedERC20_1F {
    string public constant name = "Mock Taxed Token - TEST ONLY";
    string public constant symbol = "TESTTAX";
    uint8 public constant decimals = 18;
    uint256 public totalSupply;
    uint256 public taxBps;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function setTax(uint256 bps) external {
        require(bps <= 1000, "MAX_10_PERCENT");
        taxBps = bps;
    }

    function mint(address to, uint256 amount) external {
        totalSupply += amount;
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        _move(msg.sender, to, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        require(allowed >= amount, "ALLOWANCE");
        if (allowed != type(uint256).max) allowance[from][msg.sender] = allowed - amount;
        _move(from, to, amount);
        return true;
    }

    function _move(address from, address to, uint256 amount) internal {
        require(to != address(0), "ZERO_TO");
        require(balanceOf[from] >= amount, "BALANCE");
        balanceOf[from] -= amount;
        uint256 fee = amount * taxBps / 10_000;
        balanceOf[to] += amount - fee;
        totalSupply -= fee;
    }
}

contract ZVQDEXPhase1FRemediation {
    Vm1F private constant vm = Vm1F(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 private constant DEADLINE = type(uint256).max;

    WZVQ private wrapper;
    MockTaxedERC20_1F private token;
    ZVQFactory private factoryLegacy;
    ZVQFactory private factoryV2;
    ZVQRouter private legacy;
    ZVQRouterV2Candidate private candidate;

    receive() external payable {}

    function setUp() public {
        wrapper = new WZVQ();
        token = new MockTaxedERC20_1F();
        factoryLegacy = new ZVQFactory();
        factoryV2 = new ZVQFactory();
        legacy = new ZVQRouter(address(factoryLegacy), address(wrapper));
        candidate = new ZVQRouterV2Candidate(address(factoryV2), address(wrapper), address(token));
        token.mint(address(this), 100_000 ether);
        token.approve(address(legacy), type(uint256).max);
        token.approve(address(candidate), type(uint256).max);
        vm.deal(address(this), 100_000 ether);
    }

    function _path(address a, address b) internal pure returns (address[] memory p) {
        p = new address[](2);
        p[0] = a;
        p[1] = b;
    }

    function _seedLegacy() internal {
        token.setTax(0);
        legacy.addLiquidityZVQ{value: 100 ether}(
            address(token), 100 ether, 100 ether, 100 ether, address(this), DEADLINE
        );
    }

    function _seedCandidate() internal {
        token.setTax(0);
        candidate.addLiquidityZVQ{value: 100 ether}(
            address(token), 100 ether, 100 ether, 100 ether, address(this), DEADLINE
        );
    }

    // A PASS here confirms the pre-existing weakness is reproduced, NOT that the old Router is safe.
    function test1F_LegacyNativeSwapAllowsTaxedOutputBelowMin() public {
        _seedLegacy();
        token.setTax(1000);
        address[] memory path = _path(address(wrapper), address(token));
        uint256 expectedOut = legacy.getAmountsOut(10 ether, path)[1];
        uint256 oldBalance = token.balanceOf(address(this));
        legacy.swapExactZVQForTokens{value: 10 ether}(expectedOut, path, address(this), DEADLINE);
        uint256 netReceived = token.balanceOf(address(this)) - oldBalance;
        require(netReceived < expectedOut, "WEAKNESS_NOT_REPRODUCED");
        require(netReceived > 0, "NO_OUTPUT");
    }

    function test1F_CandidateNativeSwapRevertsTaxedOutputAtomically() public {
        _seedCandidate();
        token.setTax(1000);
        address[] memory path = _path(address(wrapper), address(token));
        uint256 minOut = candidate.getAmountsOut(10 ether, path)[1];
        address pair = factoryV2.getPair(address(token), address(wrapper));
        (uint112 reserve0, uint112 reserve1,) = ZVQPair(pair).getReserves();
        uint256 preBalance = token.balanceOf(address(this));
        uint256 preSupply = wrapper.totalSupply();
        (bool ok,) = address(candidate).call{value: 10 ether}(
            abi.encodeWithSelector(candidate.swapExactZVQForTokens.selector, minOut, path, address(this), DEADLINE)
        );
        require(!ok, "CANDIDATE_ACCEPTED_TAXED_OUTPUT");
        require(token.balanceOf(address(this)) == preBalance, "FAILED_SWAP_CHANGED_USER_TOKEN");
        require(wrapper.totalSupply() == preSupply, "FAILED_SWAP_CHANGED_WRAPPER");
        (uint112 later0, uint112 later1,) = ZVQPair(pair).getReserves();
        require(later0 == reserve0 && later1 == reserve1, "FAILED_SWAP_CHANGED_RESERVES");
    }

    // A PASS here demonstrates the legacy contribution minimum is applied before transfer tax.
    function test1F_LegacyTaxedLiquidityNetContributionBelowMin() public {
        token.setTax(1000);
        legacy.addLiquidityZVQ{value: 1 ether}(
            address(token), 10 ether, 95 ether / 10, 95 ether / 100, address(this), DEADLINE
        );
        address pair = factoryLegacy.getPair(address(token), address(wrapper));
        require(token.balanceOf(pair) == 9 ether, "TAXED_RECEIPT_NOT_9");
        require(token.balanceOf(pair) < 95 ether / 10, "WEAKNESS_NOT_REPRODUCED");
    }

    function test1F_CandidateRejectsTaxedLiquidityWithoutPair() public {
        token.setTax(1000);
        uint256 beforeBalance = token.balanceOf(address(this));
        (bool ok,) = address(candidate).call{value: 1 ether}(
            abi.encodeWithSelector(
                candidate.addLiquidityZVQ.selector,
                address(token), 10 ether, 95 ether / 10, 95 ether / 100, address(this), DEADLINE
            )
        );
        require(!ok, "CANDIDATE_ACCEPTED_TAXED_LIQUIDITY");
        require(factoryV2.allPairsLength() == 0, "FAILED_TX_CREATED_PAIR");
        require(token.balanceOf(address(this)) == beforeBalance, "FAILED_TX_SPENT_TOKENS");
    }

    function test1F_CandidateStandardNativeSwapExactReceipt() public {
        _seedCandidate();
        address[] memory path = _path(address(wrapper), address(token));
        uint256 output = candidate.getAmountsOut(1 ether, path)[1];
        uint256 oldBalance = token.balanceOf(address(this));
        candidate.swapExactZVQForTokens{value: 1 ether}(output, path, address(this), DEADLINE);
        require(token.balanceOf(address(this)) == oldBalance + output, "EXACT_TRANSFER_INVARIANT");
    }

    function test1F_CandidateRejectsSpoofedFactoryPair() public {
        address eoa = address(0xC0FFEE);
        factoryV2.createPair(address(wrapper), eoa);
        address[] memory path = _path(address(wrapper), eoa);
        (bool ok,) = address(candidate).staticcall(
            abi.encodeWithSelector(candidate.getAmountsOut.selector, 1 ether, path)
        );
        require(!ok, "ROUTER_ADMITTED_NO_CODE_EOA_TOKEN");
    }
}
