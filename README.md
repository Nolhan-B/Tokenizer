# Tokenizer — Mulhouse42 (M42)

An ERC-20 token on the **Ethereum Sepolia testnet**, plus a **2-of-3 multisig** (bonus) that owns it.

## Deployed contracts

| | Value |
|---|---|
| Network | Ethereum **Sepolia** testnet (chain id 11155111) |
| Token name / ticker | Mulhouse42 / **M42** |
| Token contract | `0x5D7e65A45D6434c96D3c5C25dDADFA492Cd15256` — [Etherscan](https://sepolia.etherscan.io/address/0x5D7e65A45D6434c96D3c5C25dDADFA492Cd15256) |
| MultiSig42 contract (bonus) | `0x6b5a7e7A0D635165723790E83377B72bF47E6B32` — [Etherscan](https://sepolia.etherscan.io/address/0x6b5a7e7A0D635165723790E83377B72bF47E6B32) |

## Repository layout

```
README.md            this file: choices and their reasons
code/                Solidity smart contracts (Mulhouse42.sol, MultiSig42.sol)
deployment/          deployment scripts, tests, .env.example, addresses.json
documentation/       whitepaper and user guide
hardhat.config.js    Hardhat config (points to code/ and deployment/)
```

## Choices and their reasons

| Choice | Why |
|---|---|
| **Ethereum Sepolia testnet** | The subject allows any public testnet. We first targeted BNB Chain testnet, but its official faucet requires holding real BNB on mainnet. Sepolia is Ethereum's main testnet, its ETH is free (e.g. Google Cloud faucet) and has no value, and Etherscan is the reference explorer. The contracts are plain EVM code: the same files deploy unchanged on BNB Chain testnet (`--network bscTestnet` is configured). |
| **ERC-20 standard** | The token standard of Ethereum, required by the subject. BEP-20 (BNB Chain) is the same interface (`totalSupply`, `balanceOf`, `transfer`, `approve`, `allowance`, `transferFrom`, `Transfer`/`Approval` events), so wallets and explorers recognize it automatically. |
| **Solidity 0.8.28** | Native language of EVM chains. Since 0.8, arithmetic overflows revert automatically. |
| **OpenZeppelin Contracts v5** | Audited, widely used implementations. Rewriting ERC-20 by hand adds bug risk and no value; we only write what is specific to our token. |
| **Hardhat** | Compiles, tests on a local chain, deploys and verifies on Etherscan from one tool, with JavaScript scripts. |
| **Name "Mulhouse42", ticker "M42"** | Contains "42" as required; refers to our campus. |
| **18 decimals** | Standard value, the same as ETH; wallets expect it. |
| **Cap of 42,000,000 M42, 4,200,000 minted at deployment** | A hard cap makes the maximum supply predictable for holders: even the owner can never exceed it. |
| **Owner-only `mint`** | New tokens can only be created by the administrator (the multisig in the bonus). |
| **`burn` for everyone** | Holders can destroy their own tokens; nobody can burn someone else's tokens without an allowance. |
| **`pause` / `unpause`** | Emergency stop if a key leaks or a bug is found. |
| **`Ownable2Step`, `renounceOwnership` disabled** | Ownership transfer requires the new owner to accept, so a typo cannot lose the admin role. Renouncing is disabled because a paused token without an owner would stay frozen forever. |
| **Bonus: custom `MultiSig42`, 2-of-3** | Owner powers (mint, pause, ownership) need 2 of 3 signers to agree: one stolen key is not enough, and one lost key does not lock the token. It is written by hand (about 150 lines) so that every line can be explained during the evaluation. |

## Quick start

```bash
npm install
npm test                                   # 11 tests on a local in-memory chain
cp deployment/.env.example deployment/.env # then fill in your testnet keys
npm run deploy:token                       # deploy M42 on Sepolia
npm run demo:token                         # transfer / approve / burn demo
npm run deploy:multisig                    # bonus: hand ownership to the 2-of-3 multisig
npm run demo:multisig                      # bonus: mint through the multisig
```

See [documentation/](documentation/) for the whitepaper and the full user guide.
