# Mulhouse42 (M42) — Whitepaper

## 1. Purpose

M42 is a community token for the 42 Mulhouse campus. It can represent participation points: rewards for peer evaluations, events or contributions, which students can then exchange with each other. It runs on a public blockchain, so anyone can check balances and the full history of transactions on Etherscan, without trusting a central database.

This is an educational project on a **testnet**. M42 has no monetary value.

## 2. Token specifications

| Property | Value |
|---|---|
| Name | Mulhouse42 |
| Symbol (ticker) | M42 |
| Standard | ERC-20 (also BEP-20 compatible) |
| Decimals | 18 |
| Initial supply | 4,200,000 M42, minted to the deployer |
| Maximum supply (cap) | 42,000,000 M42, enforced by the contract |
| Network | Ethereum Sepolia testnet (chain id 11155111) |

## 3. Features

- **Standard ERC-20 operations**: `transfer`, `approve`, `transferFrom`, `balanceOf`, `allowance`, `totalSupply`.
- **Mint** (owner only): creates new tokens, never above the cap.
- **Burn** (any holder): `burn(amount)` destroys your own tokens; `burnFrom(account, amount)` uses an allowance.
- **Pause** (owner only): freezes all transfers, mints and burns in an emergency; `unpause` resumes.
- **Two-step ownership**: `transferOwnership(newOwner)` then `acceptOwnership()` called by the new owner.

## 4. Governance and security

| Risk | Mitigation |
|---|---|
| Unlimited inflation | Hard cap of 42M checked on every mint (`ERC20Capped`). |
| Unauthorized mint/pause | `onlyOwner` modifier. After the bonus setup, the owner is a 2-of-3 multisig. |
| Single private key stolen | Multisig: an attacker with one key cannot do anything alone. |
| One signer loses their key | 2-of-3: the two remaining signers can still act. |
| Ownership sent to a wrong address | `Ownable2Step`: the receiver must accept. |
| Token frozen forever | `renounceOwnership` is disabled. |
| Bugs in token logic | Built on audited OpenZeppelin v5 code; 11 automated tests. |
| Overflow | Solidity ≥ 0.8 reverts on overflow. |
| Multisig re-entrancy / double execution | `executed` flag set before the external call. |

**Known limitations (by design):** the owner can pause transfers, which is a centralization trade-off accepted for emergency safety. The multisig's signer list is fixed at deployment: changing signers requires deploying a new multisig and transferring ownership to it (which itself needs 2 of 3 signatures).

## 5. Architecture

```
  signer 1 ─┐
  signer 2 ─┼─> MultiSig42 (2-of-3) ──owner──> Mulhouse42 (M42 token) <── holders
  signer 3 ─┘    submit / confirm /              mint, pause, unpause       transfer, approve,
                 revoke / execute                                            burn
```

A multisig transaction is the encoded call to make (for example `mint(0xAlice, 1000e18)`). One signer `submit`s it, which counts as their confirmation. A second signer `confirm`s it, and any signer can then `execute` it. MultiSig42 performs the call itself, so for the token `msg.sender` is the multisig, which is the owner.
