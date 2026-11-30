// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title DoomarketToken
/// @notice Plain fixed-supply ERC-20 deployed by DOOMARKET when a token graduates.
///         No owner, no mint after construction, no tax, no blacklist, no pause.
contract DoomarketToken is ERC20 {
    constructor(string memory name_, string memory symbol_, uint256 supply_, address recipient_)
        ERC20(name_, symbol_)
    {
        require(recipient_ != address(0), "recipient=0");
        _mint(recipient_, supply_);
    }
}
