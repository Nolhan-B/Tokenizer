# MultiSig42 — how the bonus multisig works

## Why

The token owner can mint tokens and pause all transfers. If that power belongs to a single private key, a stolen key is enough to inflate the supply or freeze everyone's tokens, and a lost key leaves the token without an administrator. A **multisignature wallet** spreads that power: an action happens only if several people approve it.

## Setup on Sepolia

| | |
|---|---|
| Contract | [`0x6b5a7e7A0D635165723790E83377B72bF47E6B32`](https://sepolia.etherscan.io/address/0x6b5a7e7A0D635165723790E83377B72bF47E6B32#code) (verified) |
| Signers | 3 addresses (`getSigners()`) |
| Threshold | **2 of 3** (`threshold()`) |
| Role | Owner of the Mulhouse42 token (`owner()` on the token returns this address) |

2-of-3 means one stolen key cannot do anything alone, and one lost key does not block the two remaining signers.

## Lifecycle of a multisig transaction

```
signer A: submit(target, value, data) ──► tx #id created, 1 confirmation (A)
signer B: confirm(id)                 ──► 2 confirmations = threshold reached
any signer: execute(id)               ──► MultiSig42 calls target with data
```

- `target`: the contract to call (the token).
- `value`: native coin to send along (0 for the token).
- `data`: the encoded function call, e.g. `mint(0xAlice, 1000 * 10^18)`. It is built with `token.interface.encodeFunctionData("mint", [alice, amount])` or with any ABI encoder.
- `revoke(id)`: a signer withdraws their confirmation while the transaction is still pending.

When `execute` runs, the **multisig itself** calls the token, so for the token `msg.sender` is the multisig, which is the owner, and `onlyOwner` passes. A signer calling `mint` directly on the token is rejected, because that signer is not the owner.

## How the token was handed to the multisig

1. The deployer (old owner) called `token.transferOwnership(multisig)`, which made the multisig `pendingOwner` (Ownable2Step).
2. Multisig transaction #0 is `acceptOwnership()`: signer 1 submitted it, signer 2 confirmed it, then it was executed.

Every later owner action (mint, pause, unpause, transferOwnership) also needs 2 of 3 signatures. Transaction #1 on Sepolia is a mint of 1000 M42 done this way.

## Security rules enforced by the contract

| Rule | Code |
|---|---|
| Only signers can submit / confirm / revoke / execute | `onlySigner` |
| A signer confirms a transaction only once | `hasConfirmed[txId][signer]` |
| Execution needs `confirmations >= threshold` | `require` in `execute` |
| A transaction executes only once, even under re-entrancy | `executed = true` set **before** the external call (checks-effects-interactions) |
| A failed call reverts everything and shows the token's error | revert data is bubbled up |
| Valid configuration | constructor rejects 0 signers, a zero address, duplicates, threshold 0 or above N |

## Try it

- Script: `npm run demo:multisig` (optional `AMOUNT=500 RECIPIENT=0x...`). It shows the direct mint rejected, execution with 1 confirmation rejected, then success with 2.
- Etherscan: on the multisig's *Write Contract* tab, connect a signer wallet and call `submit`, `confirm`, then `execute`. The *Events* tab lists `Submitted`, `Confirmed` and `Executed`.
