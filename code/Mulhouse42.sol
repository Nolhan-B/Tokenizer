// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/*
 * Mulhouse42 Token (M42)
 * ----------------------
 * An ERC-20 token deployed on the Ethereum Sepolia testnet.
 *
 * The contract is also a valid BEP-20 token on BNB Chain: BEP-20 is the same
 * interface as ERC-20 (same functions, same events). We therefore build on
 * OpenZeppelin's audited ERC-20 code
 * instead of rewriting it (rewriting audited code = risk of bugs).
 *
 * Features:
 *   - fixed maximum supply (cap): no one can ever mint above MAX_SUPPLY
 *   - mint      : restricted to the owner, within the cap
 *   - burn      : any holder can destroy their own tokens
 *   - pause     : owner can freeze every transfer in an emergency
 *   - ownership : two-step transfer (Ownable2Step) to avoid losing control
 *                 by sending ownership to a wrong address
 *
 * For the bonus, ownership is handed to the MultiSig42 contract, so that
 * mint / pause / unpause require several signatures.
 */

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Burnable} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import {ERC20Capped} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Capped.sol";
import {ERC20Pausable} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Pausable.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

contract Mulhouse42 is ERC20, ERC20Burnable, ERC20Capped, ERC20Pausable, Ownable2Step {
    /// @notice Hard limit on the number of tokens that can ever exist: 42 million.
    /// @dev ERC-20 amounts are integers; 18 decimals means 1 token = 10**18 units.
    uint256 public constant MAX_SUPPLY = 42_000_000 * 10 ** 18;

    /// @notice Tokens minted to the deployer at creation: 4.2 million.
    uint256 public constant INITIAL_SUPPLY = 4_200_000 * 10 ** 18;

    /// @param initialOwner address that receives the initial supply and admin rights.
    constructor(address initialOwner)
        ERC20("Mulhouse42", "M42")
        ERC20Capped(MAX_SUPPLY)
        Ownable(initialOwner)
    {
        _mint(initialOwner, INITIAL_SUPPLY);
    }

    /// @notice Create new tokens. Only the owner can call it, and the cap is enforced.
    /// @param recipient address receiving the new tokens
    /// @param amount number of units (remember the 18 decimals)
    function mint(address recipient, uint256 amount) external onlyOwner {
        _mint(recipient, amount);
    }

    /// @notice Emergency stop: blocks transfers, mints and burns.
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice Resume normal operation after a pause.
    function unpause() external onlyOwner {
        _unpause();
    }

    /// @notice Disabled on purpose: an owner-less token could never be
    ///         unpaused, so we refuse to give up ownership by mistake.
    function renounceOwnership() public view override onlyOwner {
        revert("Mulhouse42: renouncing ownership is disabled");
    }

    /// @dev Every balance change (transfer, mint, burn) goes through _update.
    ///      Several parents define it (Capped checks the cap, Pausable checks
    ///      the pause), so Solidity requires us to say we combine them all.
    function _update(address from, address to, uint256 value)
        internal
        override(ERC20, ERC20Capped, ERC20Pausable)
    {
        super._update(from, to, value);
    }
}
