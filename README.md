# Tokenizer — Mulhouse42 (M42)

An ERC-20 token on the **Ethereum Sepolia testnet**, plus a **2-of-3 multisig** (bonus) that owns it.

## Deployed contracts

| | Value |
|---|---|
| Network | Ethereum **Sepolia** testnet (chain id 11155111) |
| Token name / ticker | Mulhouse42 / **M42** |
| Token contract | `0x5D7e65A45D6434c96D3c5C25dDADFA492Cd15256` |
| Token page (name, ticker, holders, transfers) | https://sepolia.etherscan.io/token/0x5D7e65A45D6434c96D3c5C25dDADFA492Cd15256 |
| Token source code (verified) | https://sepolia.etherscan.io/address/0x5D7e65A45D6434c96D3c5C25dDADFA492Cd15256#code |
| MultiSig42 contract (bonus), owner of the token | `0x6b5a7e7A0D635165723790E83377B72bF47E6B32` — [Etherscan](https://sepolia.etherscan.io/address/0x6b5a7e7A0D635165723790E83377B72bF47E6B32#code) |

## Repository layout

```
README.md            this file: choices and their reasons
code/                Solidity smart contracts (Mulhouse42.sol, MultiSig42.sol)
deployment/          deployment scripts, tests, .env.example, addresses.json
documentation/       whitepaper and user guide
hardhat.config.js    Hardhat config (points to code/ and deployment/)
```

## Choice of platform

| Platform | Language / standard | Pros | Cons for this project |
|---|---|---|---|
| **Ethereum** (Sepolia testnet) ✅ | Solidity, ERC-20 | The reference smart-contract chain, the largest ecosystem, documentation and tooling; Etherscan; free Sepolia ETH (PoW or Google faucets) | Mainnet fees are high (irrelevant on a testnet) |
| BNB Smart Chain (testnet) | Solidity, BEP-20 | Partner of the subject, cheap and fast, EVM-compatible | The official faucet requires holding real BNB on mainnet |
| Polygon PoS (Amoy testnet) | Solidity, ERC-20 | EVM-compatible, cheap | Faucets also gated; smaller tooling ecosystem |
| Solana (devnet) | Rust, SPL Token | Very fast and cheap | Tokens are created via the SPL Token program rather than a contract we write, so there is less code to show; Rust/Anchor is a steeper learning curve |
| Tezos, Cardano… | Michelson/SmartPy, Plutus… | Formal-verification friendly | Small ecosystems, less tooling and documentation |

We chose an **EVM chain** because one codebase then works on Ethereum, BNB Chain, Polygon and the others. Among those chains we chose **Sepolia** because its test ETH was obtainable for free. The same contracts are ready for BNB Chain testnet: `--network bscTestnet` is configured.

## Choice of language: Solidity

Solidity is the native language of EVM smart contracts: statically typed, with a syntax close to JavaScript and C++. It is the language of the ERC-20 reference implementations, of OpenZeppelin, and of every major tool (Hardhat, Remix, Etherscan verification). Vyper also targets the EVM, but its ecosystem is much smaller. Deployment and test scripts are written in **JavaScript** (Hardhat + ethers.js).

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

## Deploying from a fresh clone (e.g. during the evaluation)

```bash
git clone <repo> tokenizer && cd tokenizer
npm install && npm test
# Option A, no key needed: local blockchain
npx hardhat node                                                           # terminal 1
npx hardhat run deployment/scripts/1-deploy-token.js --network localhost   # terminal 2, then scripts 2, 3, 4
# Option B, public testnet: create deployment/.env from .env.example with funded testnet keys
npm run deploy:token
```

No private key or API key is committed: they live only in `deployment/.env`, which is git-ignored. Every script checks its inputs (missing keys, no gas, nothing deployed yet, invalid address or amount, cap exceeded, token paused, wrong owner…). When a check fails, the script prints a clear error message instead of crashing.

## Documentation

- [documentation/whitepaper.md](documentation/whitepaper.md): purpose, tokenomics, security model
- [documentation/user-guide.md](documentation/user-guide.md): install, deploy, use the token, use the explorer
- [documentation/multisig.md](documentation/multisig.md): how the bonus multisig works
