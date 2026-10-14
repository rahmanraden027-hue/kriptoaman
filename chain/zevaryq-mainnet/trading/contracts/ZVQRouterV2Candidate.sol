// PHASE 1F EXPERIMENTAL / UNDEPLOYED / NOT SECURITY-CERTIFIED.
// Candidate for a separate deployment only AFTER independent audit and risk approval.
// This source does not change or upgrade the already deployed Router.
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./ZVQFactory.sol";
import "./ZVQPair.sol";
import "./interfaces/IERC20Minimal.sol";

interface IWZVQ1F is IERC20Minimal {
    function deposit() external payable;
    function withdraw(uint256 amount) external;
}

/// @title ZEVARYQ Router
/// @notice Candidate single-hop constant-product router for Chain ID 22028.
/// @dev Source/test candidate only. The WETH() function is a V2-compatibility alias and returns WZVQ.
contract ZVQRouterV2Candidate {
    address public immutable factory;
    address public immutable WZVQ;
    address public immutable approvedQuoteToken;

    modifier ensure(uint256 deadline) {
        require(deadline >= block.timestamp, "ZVQRouter: EXPIRED");
        _;
    }

    constructor(address _factory, address _wzvq, address _approvedQuoteToken) {
        require(_factory != address(0), "ZVQRouter: ZERO_FACTORY");
        require(_wzvq != address(0), "ZVQRouter: ZERO_WZVQ");
        factory = _factory;
        WZVQ = _wzvq;
        require(_approvedQuoteToken != address(0) && _approvedQuoteToken != _wzvq, "ZVQRouterV2: BAD_QUOTE");
        require(_approvedQuoteToken.code.length != 0, "ZVQRouterV2: QUOTE_NO_CODE");
        approvedQuoteToken = _approvedQuoteToken;
    }

    receive() external payable {
        require(msg.sender == WZVQ, "ZVQRouter: DIRECT_ZVQ");
    }

    /// @notice V2 tooling compatibility alias. This chain's wrapped native asset is WZVQ, not WETH.
    function WETH() external view returns (address) {
        return WZVQ;
    }

    function quote(uint256 amountA, uint256 reserveA, uint256 reserveB) public pure returns (uint256 amountB) {
        require(amountA > 0, "ZVQRouter: INSUFFICIENT_AMOUNT");
        require(reserveA > 0 && reserveB > 0, "ZVQRouter: INSUFFICIENT_LIQUIDITY");
        amountB = (amountA * reserveB) / reserveA;
    }

    function getAmountOut(uint256 amountIn, uint256 reserveIn, uint256 reserveOut)
        public
        pure
        returns (uint256 amountOut)
    {
        require(amountIn > 0, "ZVQRouter: INSUFFICIENT_INPUT");
        require(reserveIn > 0 && reserveOut > 0, "ZVQRouter: INSUFFICIENT_LIQUIDITY");
        uint256 amountInWithFee = amountIn * 997;
        amountOut = (amountInWithFee * reserveOut) / (reserveIn * 1000 + amountInWithFee);
    }

    function getAmountsOut(uint256 amountIn, address[] calldata path) external view returns (uint256[] memory amounts) {
        (address tokenIn, address tokenOut) = _validatePath(path);
        address pair = ZVQFactory(factory).getPair(tokenIn, tokenOut);
        require(pair != address(0), "ZVQRouter: PAIR_MISSING");
        (uint256 reserveIn, uint256 reserveOut) = _reservesFor(pair, tokenIn, tokenOut);
        amounts = new uint256[](2);
        amounts[0] = amountIn;
        amounts[1] = getAmountOut(amountIn, reserveIn, reserveOut);
    }

    function _validatePath(address[] calldata path) internal view returns (address tokenIn, address tokenOut) {
        require(path.length == 2, "ZVQRouter: SINGLE_HOP_ONLY");
        tokenIn = path[0];
        tokenOut = path[1];
        require(tokenIn != address(0) && tokenOut != address(0), "ZVQRouter: ZERO_TOKEN");
        require(tokenIn != tokenOut, "ZVQRouter: IDENTICAL_TOKENS");
        _onlyAdmittedPair(tokenIn, tokenOut);
    }

    function _pairFor(address tokenA, address tokenB) internal returns (address pair) {
        _onlyAdmittedPair(tokenA, tokenB);
        pair = ZVQFactory(factory).getPair(tokenA, tokenB);
        if (pair == address(0)) pair = ZVQFactory(factory).createPair(tokenA, tokenB);
    }

    function _reservesFor(address pair, address tokenA, address tokenB)
        internal
        view
        returns (uint256 reserveA, uint256 reserveB)
    {
        _onlyAdmittedPair(tokenA, tokenB);
        (uint112 reserve0, uint112 reserve1,) = ZVQPair(pair).getReserves();
        if (tokenA < tokenB) return (reserve0, reserve1);
        return (reserve1, reserve0);
    }

    function _optimalAmounts(
        uint256 amountADesired,
        uint256 amountBDesired,
        uint256 amountAMin,
        uint256 amountBMin,
        uint256 reserveA,
        uint256 reserveB
    ) internal pure returns (uint256 amountA, uint256 amountB) {
        require(amountADesired >= amountAMin, "ZVQRouter: A_DESIRED_LT_MIN");
        require(amountBDesired >= amountBMin, "ZVQRouter: B_DESIRED_LT_MIN");

        if (reserveA == 0 && reserveB == 0) return (amountADesired, amountBDesired);

        uint256 amountBOptimal = quote(amountADesired, reserveA, reserveB);
        if (amountBOptimal <= amountBDesired) {
            require(amountBOptimal >= amountBMin, "ZVQRouter: B_MIN");
            return (amountADesired, amountBOptimal);
        }

        uint256 amountAOptimal = quote(amountBDesired, reserveB, reserveA);
        require(amountAOptimal >= amountAMin, "ZVQRouter: A_MIN");
        return (amountAOptimal, amountBDesired);
    }

    function _addLiquidity(
        address tokenA,
        address tokenB,
        uint256 amountADesired,
        uint256 amountBDesired,
        uint256 amountAMin,
        uint256 amountBMin,
        address to
    ) internal returns (uint256 amountA, uint256 amountB, uint256 liquidity) {
        require(to != address(0), "ZVQRouter: ZERO_TO");
        address pair = _pairFor(tokenA, tokenB);
        (uint256 reserveA, uint256 reserveB) = _reservesFor(pair, tokenA, tokenB);
        (amountA, amountB) = _optimalAmounts(amountADesired, amountBDesired, amountAMin, amountBMin, reserveA, reserveB);

        uint256 oldA = IERC20Minimal(tokenA).balanceOf(pair);
        uint256 oldB = IERC20Minimal(tokenB).balanceOf(pair);
        require(IERC20Minimal(tokenA).transferFrom(msg.sender, pair, amountA), "ZVQRouter: TRANSFER_A");
        require(IERC20Minimal(tokenB).transferFrom(msg.sender, pair, amountB), "ZVQRouter: TRANSFER_B");
        require(IERC20Minimal(tokenA).balanceOf(pair) == oldA + amountA, "ZVQRouterV2: NET_A_MISMATCH");
        require(IERC20Minimal(tokenB).balanceOf(pair) == oldB + amountB, "ZVQRouterV2: NET_B_MISMATCH");
        liquidity = ZVQPair(pair).mint(to);
    }

    function addLiquidity(
        address tokenA,
        address tokenB,
        uint256 amountADesired,
        uint256 amountBDesired,
        uint256 amountAMin,
        uint256 amountBMin,
        address to,
        uint256 deadline
    ) external ensure(deadline) returns (uint256 amountA, uint256 amountB, uint256 liquidity) {
        return _addLiquidity(tokenA, tokenB, amountADesired, amountBDesired, amountAMin, amountBMin, to);
    }

    function addLiquidityZVQ(
        address token,
        uint256 amountTokenDesired,
        uint256 amountTokenMin,
        uint256 amountZVQMin,
        address to,
        uint256 deadline
    ) external payable ensure(deadline) returns (uint256 amountToken, uint256 amountZVQ, uint256 liquidity) {
        require(to != address(0), "ZVQRouter: ZERO_TO");
        address pair = _pairFor(token, WZVQ);
        (uint256 reserveToken, uint256 reserveWZVQ) = _reservesFor(pair, token, WZVQ);
        (amountToken, amountZVQ) =
            _optimalAmounts(amountTokenDesired, msg.value, amountTokenMin, amountZVQMin, reserveToken, reserveWZVQ);

        uint256 oldToken = IERC20Minimal(token).balanceOf(pair);
        require(IERC20Minimal(token).transferFrom(msg.sender, pair, amountToken), "ZVQRouter: TOKEN_TRANSFER");
        require(IERC20Minimal(token).balanceOf(pair) == oldToken + amountToken, "ZVQRouterV2: NET_TOKEN_MISMATCH");
        IWZVQ1F(WZVQ).deposit{value: amountZVQ}();
        require(IWZVQ1F(WZVQ).transfer(pair, amountZVQ), "ZVQRouter: WZVQ_TRANSFER");
        liquidity = ZVQPair(pair).mint(to);

        if (msg.value > amountZVQ) {
            (bool ok,) = msg.sender.call{value: msg.value - amountZVQ}("");
            require(ok, "ZVQRouter: REFUND");
        }
    }

    function removeLiquidity(
        address tokenA,
        address tokenB,
        uint256 liquidity,
        uint256 amountAMin,
        uint256 amountBMin,
        address to,
        uint256 deadline
    ) public ensure(deadline) returns (uint256 amountA, uint256 amountB) {
        require(to != address(0), "ZVQRouter: ZERO_TO");
        _onlyAdmittedPair(tokenA, tokenB);
        address pair = ZVQFactory(factory).getPair(tokenA, tokenB);
        require(pair != address(0), "ZVQRouter: PAIR_MISSING");
        uint256 beforeA = IERC20Minimal(tokenA).balanceOf(to);
        uint256 beforeB = IERC20Minimal(tokenB).balanceOf(to);
        require(ZVQPair(pair).transferFrom(msg.sender, pair, liquidity), "ZVQRouter: LP_TRANSFER");

        (uint256 amount0, uint256 amount1) = ZVQPair(pair).burn(to);
        if (tokenA < tokenB) {
            (amountA, amountB) = (amount0, amount1);
        } else {
            (amountA, amountB) = (amount1, amount0);
        }
        require(amountA >= amountAMin && amountB >= amountBMin, "ZVQRouter: SLIPPAGE");
        require(IERC20Minimal(tokenA).balanceOf(to) == beforeA + amountA, "ZVQRouterV2: NET_OUT_A_MISMATCH");
        require(IERC20Minimal(tokenB).balanceOf(to) == beforeB + amountB, "ZVQRouterV2: NET_OUT_B_MISMATCH");
    }

    function removeLiquidityZVQ(
        address token,
        uint256 liquidity,
        uint256 amountTokenMin,
        uint256 amountZVQMin,
        address to,
        uint256 deadline
    ) external ensure(deadline) returns (uint256 amountToken, uint256 amountZVQ) {
        require(to != address(0), "ZVQRouter: ZERO_TO");
        (amountToken, amountZVQ) =
            removeLiquidity(token, WZVQ, liquidity, amountTokenMin, amountZVQMin, address(this), deadline);
        uint256 beforeToken = IERC20Minimal(token).balanceOf(to);
        require(IERC20Minimal(token).transfer(to, amountToken), "ZVQRouter: TOKEN_OUT");
        require(IERC20Minimal(token).balanceOf(to) == beforeToken + amountToken, "ZVQRouterV2: NET_REMOVE_TOKEN_MISMATCH");
        IWZVQ1F(WZVQ).withdraw(amountZVQ);
        (bool ok,) = to.call{value: amountZVQ}("");
        require(ok, "ZVQRouter: ZVQ_OUT");
    }

    function swapExactTokensForTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external ensure(deadline) returns (uint256[] memory amounts) {
        (address tokenIn, address tokenOut) = _validatePath(path);
        uint256 amountOut = _swapExactTokensForTokens(amountIn, amountOutMin, tokenIn, tokenOut, to);
        amounts = _amounts(amountIn, amountOut);
    }

    function swapExactZVQForTokens(uint256 amountOutMin, address[] calldata path, address to, uint256 deadline)
        public
        payable
        ensure(deadline)
        returns (uint256[] memory amounts)
    {
        (address tokenIn, address tokenOut) = _validatePath(path);
        require(tokenIn == WZVQ, "ZVQRouter: PATH_NOT_WZVQ");
        uint256 amountOut = _swapExactNativeForTokens(msg.value, amountOutMin, tokenOut, to);
        amounts = _amounts(msg.value, amountOut);
    }

    function swapExactTokensForZVQ(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) public ensure(deadline) returns (uint256[] memory amounts) {
        (address tokenIn, address tokenOut) = _validatePath(path);
        require(tokenOut == WZVQ, "ZVQRouter: PATH_NOT_WZVQ");
        uint256 amountOut = _swapExactTokensForNative(amountIn, amountOutMin, tokenIn, to);
        amounts = _amounts(amountIn, amountOut);
    }

    /// @notice Compatibility alias for V2 clients. Native asset remains ZVQ.
    function swapExactETHForTokens(uint256 amountOutMin, address[] calldata path, address to, uint256 deadline)
        external
        payable
        ensure(deadline)
        returns (uint256[] memory amounts)
    {
        (address tokenIn, address tokenOut) = _validatePath(path);
        require(tokenIn == WZVQ, "ZVQRouter: PATH_NOT_WZVQ");
        uint256 amountOut = _swapExactNativeForTokens(msg.value, amountOutMin, tokenOut, to);
        amounts = _amounts(msg.value, amountOut);
    }

    /// @notice Compatibility alias for V2 clients. Native asset remains ZVQ.
    function swapExactTokensForETH(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external ensure(deadline) returns (uint256[] memory amounts) {
        (address tokenIn, address tokenOut) = _validatePath(path);
        require(tokenOut == WZVQ, "ZVQRouter: PATH_NOT_WZVQ");
        uint256 amountOut = _swapExactTokensForNative(amountIn, amountOutMin, tokenIn, to);
        amounts = _amounts(amountIn, amountOut);
    }

    function _swapExactTokensForTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address tokenIn,
        address tokenOut,
        address to
    ) internal returns (uint256 amountOut) {
        require(to != address(0), "ZVQRouter: ZERO_TO");
        address pair = ZVQFactory(factory).getPair(tokenIn, tokenOut);
        require(pair != address(0), "ZVQRouter: PAIR_MISSING");
        (uint256 reserveIn, uint256 reserveOut) = _reservesFor(pair, tokenIn, tokenOut);
        amountOut = getAmountOut(amountIn, reserveIn, reserveOut);
        require(amountOut >= amountOutMin, "ZVQRouter: INSUFFICIENT_OUTPUT");

        uint256 beforeIn = IERC20Minimal(tokenIn).balanceOf(pair);
        uint256 beforeOut = IERC20Minimal(tokenOut).balanceOf(to);
        require(IERC20Minimal(tokenIn).transferFrom(msg.sender, pair, amountIn), "ZVQRouter: TRANSFER_IN");
        require(IERC20Minimal(tokenIn).balanceOf(pair) == beforeIn + amountIn, "ZVQRouterV2: NET_SWAP_IN_MISMATCH");
        _pairSwap(pair, tokenIn, tokenOut, amountOut, to);
        require(IERC20Minimal(tokenOut).balanceOf(to) == beforeOut + amountOut, "ZVQRouterV2: NET_SWAP_OUT_MISMATCH");
    }

    function _swapExactNativeForTokens(uint256 amountIn, uint256 amountOutMin, address tokenOut, address to)
        internal
        returns (uint256 amountOut)
    {
        require(to != address(0), "ZVQRouter: ZERO_TO");
        require(amountIn > 0, "ZVQRouter: ZERO_ZVQ");
        address pair = ZVQFactory(factory).getPair(WZVQ, tokenOut);
        require(pair != address(0), "ZVQRouter: PAIR_MISSING");
        (uint256 reserveIn, uint256 reserveOut) = _reservesFor(pair, WZVQ, tokenOut);
        amountOut = getAmountOut(amountIn, reserveIn, reserveOut);
        require(amountOut >= amountOutMin, "ZVQRouter: INSUFFICIENT_OUTPUT");

        uint256 beforeOut = IERC20Minimal(tokenOut).balanceOf(to);
        IWZVQ1F(WZVQ).deposit{value: amountIn}();
        require(IWZVQ1F(WZVQ).transfer(pair, amountIn), "ZVQRouter: WZVQ_TRANSFER");
        _pairSwap(pair, WZVQ, tokenOut, amountOut, to);
        require(IERC20Minimal(tokenOut).balanceOf(to) == beforeOut + amountOut, "ZVQRouterV2: NET_NATIVE_SWAP_OUT_MISMATCH");
    }

    function _swapExactTokensForNative(uint256 amountIn, uint256 amountOutMin, address tokenIn, address to)
        internal
        returns (uint256 amountOut)
    {
        require(to != address(0), "ZVQRouter: ZERO_TO");
        address pair = ZVQFactory(factory).getPair(tokenIn, WZVQ);
        require(pair != address(0), "ZVQRouter: PAIR_MISSING");
        (uint256 reserveIn, uint256 reserveOut) = _reservesFor(pair, tokenIn, WZVQ);
        amountOut = getAmountOut(amountIn, reserveIn, reserveOut);
        require(amountOut >= amountOutMin, "ZVQRouter: INSUFFICIENT_OUTPUT");

        uint256 beforeIn = IERC20Minimal(tokenIn).balanceOf(pair);
        require(IERC20Minimal(tokenIn).transferFrom(msg.sender, pair, amountIn), "ZVQRouter: TRANSFER_IN");
        require(IERC20Minimal(tokenIn).balanceOf(pair) == beforeIn + amountIn, "ZVQRouterV2: NET_NATIVE_SWAP_IN_MISMATCH");
        _pairSwap(pair, tokenIn, WZVQ, amountOut, address(this));
        IWZVQ1F(WZVQ).withdraw(amountOut);

        (bool ok,) = to.call{value: amountOut}("");
        require(ok, "ZVQRouter: ZVQ_OUT");
    }

    function _pairSwap(address pair, address tokenIn, address tokenOut, uint256 amountOut, address to) internal {
        if (tokenIn < tokenOut) {
            ZVQPair(pair).swap(0, amountOut, to);
        } else {
            ZVQPair(pair).swap(amountOut, 0, to);
        }
    }

    function _onlyAdmittedPair(address tokenA, address tokenB) internal view {
        require(
            (tokenA == WZVQ && tokenB == approvedQuoteToken) ||
            (tokenB == WZVQ && tokenA == approvedQuoteToken),
            "ZVQRouterV2: TOKEN_NOT_ADMITTED"
        );
    }

    function _amounts(uint256 amountIn, uint256 amountOut) internal pure returns (uint256[] memory amounts) {
        amounts = new uint256[](2);
        amounts[0] = amountIn;
        amounts[1] = amountOut;
    }
}
