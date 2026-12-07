# User guide

## 1. Prerequisites

- Node.js ≥ 18 and npm
- A browser wallet (MetaMask) to look at the token
- Three **throwaway** testnet wallets (only one is needed without the bonus). Never use a wallet that holds real funds.
- Sepolia ETH for the deployer wallet, from a faucet. The Google Cloud faucet (https://cloud.google.com/application/web3/faucet/ethereum/sepolia) only needs a Google account. About 0.05 Sepolia ETH is enough for everything.

## 2. Install and test locally

```bash
npm install
npm run compile
npm test
```

The tests run on Hardhat's in-memory blockchain. They cover the ERC-20 behaviour, owner-only access, the cap, burn, pause, two-step ownership, and every multisig rule.

You can also run the whole flow on a local node, with no faucet needed:

```bash
npx hardhat node                     # terminal 1
npx hardhat run deployment/scripts/1-deploy-token.js --network localhost   # terminal 2
# ... then scripts 2, 3 and 4 the same way
```

## 3. Configure

```bash
cp deployment/.env.example deployment/.env
```

Fill in `PRIVATE_KEY` (the deployer, funded with Sepolia ETH), and for the bonus `SIGNER2_PRIVATE_KEY` and `SIGNER3_PRIVATE_KEY`. `ETHERSCAN_API_KEY` is an Etherscan API v2 key, which works for Sepolia Etherscan; it is only needed for source verification. `deployment/.env` is git-ignored.

## 4. Deploy and verify the token

```bash
npm run deploy:token
npx hardhat verify --network sepolia <TOKEN_ADDRESS> <DEPLOYER_ADDRESS>
```

The address is saved in `deployment/addresses.json`. After verification, Etherscan shows the source code with *Read Contract* and *Write Contract* tabs. You can call every function from there by connecting MetaMask.

## 5. Demonstrate the token

```bash
npm run demo:token                         # random recipient
RECIPIENT=0xYourMetaMask npm run demo:token # or send to your own wallet
```

It prints the token info, then transfers 42 M42, approves 10 M42 and burns 1 M42.

**See it in MetaMask:** enable test networks (*Settings → Advanced → Show test networks*) and select *Sepolia*. Then use *Import tokens* and paste the token address. M42 and its 18 decimals are detected automatically.

## 5b. Using the block explorer (Etherscan)

A block explorer is a public website that reads the blockchain and displays it. Nothing on it is controlled by us: everything shown comes from the chain itself.

- **Token page**: https://sepolia.etherscan.io/token/0x5D7e65A45D6434c96D3c5C25dDADFA492Cd15256
  - It shows the name **Mulhouse42** and the ticker **M42**, the total supply, the number of holders and the decimals.
  - *Transfers* tab: every movement (mints come from `0x000…000`, burns go to it).
  - *Holders* tab: who owns how much.
- **Contract page**: https://sepolia.etherscan.io/address/0x5D7e65A45D6434c96D3c5C25dDADFA492Cd15256
  - *Transactions*: every call made to the contract, with sender, function name, status and gas fee.
  - *Contract → Code*: the verified Solidity source. Etherscan recompiled it and checked that it matches the deployed bytecode.
  - *Contract → Read Contract*: free calls to `name`, `symbol`, `totalSupply`, `cap`, `balanceOf`, `owner`, `paused`…
  - *Contract → Write Contract*: after *Connect to Web3* (MetaMask on Sepolia), send `transfer`, `approve`, `burn`… Calling `mint` or `pause` from a normal wallet fails, because only the owner (the multisig) can call them.
  - *Events*: the `Transfer`, `Approval`, `OwnershipTransferred` logs.
- **Any transaction** (`/tx/<hash>`): its status, block, sender, gas used, and the decoded input data.

## 5c. Error handling

The contracts reject invalid operations with explicit errors:
- `OwnableUnauthorizedAccount`: caller is not the owner;
- `ERC20ExceededCap`: the mint would go above 42M;
- `EnforcedPause`: the token is paused;
- `ERC20InsufficientBalance` / `ERC20InsufficientAllowance`: not enough tokens or allowance;
- `MultiSig42: …` messages for the multisig.

The scripts check everything before sending a transaction: missing or placeholder keys, no gas, contract not deployed on this network, invalid `RECIPIENT`/`AMOUNT`, cap exceeded, token paused, multisig not owner or caller not a signer. When a check fails, they print a one-line explanation and exit with code 1.

## 6. Bonus: multisig

How the multisig works is explained in [multisig.md](multisig.md).

```bash
npm run deploy:multisig
npx hardhat verify --network sepolia <MULTISIG_ADDRESS> --constructor-args deployment/scripts/multisig-args.js
npm run demo:multisig        # AMOUNT=500 RECIPIENT=0x... optional
```

`deploy:multisig` deploys a 2-of-3 MultiSig42 and sends a little Sepolia ETH to signer 2 for gas. It then calls `transferOwnership(multisig)` on the token, and has the multisig accept ownership (signer 1 submits, signer 2 confirms, then the call is executed).

`demo:multisig` shows that a mint by a single signer is rejected. It then submits a mint, shows that executing with one confirmation is rejected, gets the second confirmation and executes.

**Manually on Etherscan** (multisig contract → *Write Contract*):
1. Build the calldata, e.g. in a `npx hardhat console --network sepolia`:
   `(await ethers.getContractAt("Mulhouse42", TOKEN)).interface.encodeFunctionData("pause")`
2. Signer 1: `submit(tokenAddress, 0, calldata)` → note the `txId` in the `Submitted` event.
3. Signer 2: `confirm(txId)`.
4. Any signer: `execute(txId)`.

## 7. Function reference

### Mulhouse42

| Function | Who | Effect |
|---|---|---|
| `name()`, `symbol()`, `decimals()`, `totalSupply()`, `cap()` | anyone (read) | token info |
| `balanceOf(account)` | anyone (read) | balance in units (÷ 10^18) |
| `transfer(to, amount)` | holder | send tokens |
| `approve(spender, amount)` / `allowance(owner, spender)` | holder / read | let `spender` use your tokens |
| `transferFrom(from, to, amount)` | approved spender | move tokens within the allowance |
| `burn(amount)` / `burnFrom(account, amount)` | holder / approved spender | destroy tokens |
| `mint(to, amount)` | owner | create tokens, up to the cap |
| `pause()` / `unpause()` | owner | freeze / unfreeze all movements |
| `transferOwnership(newOwner)` / `acceptOwnership()` | owner / new owner | two-step ownership transfer |
| `owner()`, `pendingOwner()`, `paused()` | anyone (read) | admin state |

### MultiSig42

| Function | Who | Effect |
|---|---|---|
| `submit(target, value, data)` | signer | propose a call; counts as 1 confirmation; returns `txId` |
| `confirm(txId)` | signer | add your confirmation |
| `revoke(txId)` | signer | remove your confirmation before execution |
| `execute(txId)` | signer | run the call once `threshold` confirmations are reached |
| `getSigners()`, `threshold()`, `transactionCount()`, `transactions(txId)`, `hasConfirmed(txId, signer)` | anyone (read) | state |

## 8. Deploying on BNB Chain testnet instead

The contracts are standard EVM code, so they deploy unchanged on BNB Smart Chain testnet. Fund the deployer with tBNB, then run the same scripts with `--network bscTestnet` instead of `--network sepolia`. Note that the official BNB faucet requires holding a little real BNB on mainnet.
