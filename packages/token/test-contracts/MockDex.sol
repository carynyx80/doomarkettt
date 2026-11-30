// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

// TEST-ONLY minimal Uniswap-V2-shaped router/factory/pair used by the Anvil integration test.
// Never deployed to Elysium; the real router comes from DEX_ROUTER_ADDRESS.

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract MockWETH is ERC20 {
    constructor() ERC20("Wrapped HYPE", "WHYPE") {}
    function deposit() external payable { _mint(msg.sender, msg.value); }
}

contract MockPair is ERC20 {
    address public token0;
    address public token1;
    constructor(address a, address b) ERC20("LP", "LP") { token0 = a; token1 = b; }
    function mint(address to, uint256 amt) external { _mint(to, amt); }
}

contract MockFactory {
    mapping(address => mapping(address => address)) public getPair;
    function createPair(address a, address b) external returns (address p) {
        p = address(new MockPair(a, b));
        getPair[a][b] = p;
        getPair[b][a] = p;
    }
}

contract MockRouter {
    address public immutable factory;
    address public immutable WETH;
    constructor() { factory = address(new MockFactory()); WETH = address(new MockWETH()); }

    function addLiquidityETH(address token, uint256 amountTokenDesired, uint256, uint256, address to, uint256)
        external payable returns (uint256, uint256, uint256 liquidity)
    {
        address pair = MockFactory(factory).getPair(token, WETH);
        if (pair == address(0)) pair = MockFactory(factory).createPair(token, WETH);
        IERC20(token).transferFrom(msg.sender, pair, amountTokenDesired);
        MockWETH(WETH).deposit{value: msg.value}();
        IERC20(WETH).transfer(pair, msg.value);
        liquidity = 1000 ether;
        MockPair(pair).mint(to, liquidity);
        return (amountTokenDesired, msg.value, liquidity);
    }
}
