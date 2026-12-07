// Minimal demonstration of the token: read info, transfer, approve, burn.
// Usage: npx hardhat run deployment/scripts/2-demo-token.js --network sepolia
// Optional: RECIPIENT=0x... to send tokens to a specific address (e.g. your MetaMask).
const { ethers } = require("hardhat");
const { requireSigners, requireBalance, getDeployed, parseAddress, UsageError, run } = require("./common");

const TRANSFER_AMOUNT = ethers.parseUnits("42", 18);
const APPROVE_AMOUNT = ethers.parseUnits("10", 18);
const BURN_AMOUNT = ethers.parseUnits("1", 18);

async function main() {
  const [holder] = await requireSigners(1);
  await requireBalance(holder);
  const token = await getDeployed("Mulhouse42", "token", "1-deploy-token.js");
  const fmt = (v) => `${ethers.formatUnits(v, 18)} M42`;
  const recipient = process.env.RECIPIENT
    ? parseAddress(process.env.RECIPIENT, "RECIPIENT")
    : ethers.Wallet.createRandom().address;

  console.log(`Token      : ${await token.name()} (${await token.symbol()}) at ${await token.getAddress()}`);
  console.log(`Owner      : ${await token.owner()}`);
  console.log(`Supply     : ${fmt(await token.totalSupply())} / cap ${fmt(await token.cap())}`);
  const balance = await token.balanceOf(holder.address);
  console.log(`My balance : ${fmt(balance)}`);

  // Refuse early with a clear message rather than sending a transaction that will revert.
  if (await token.paused()) throw new UsageError("the token is paused: transfers are blocked until unpause()");
  if (balance < TRANSFER_AMOUNT + BURN_AMOUNT) throw new UsageError(`not enough M42 (need ${fmt(TRANSFER_AMOUNT + BURN_AMOUNT)})`);

  console.log(`\n> transfer 42 M42 to ${recipient}`);
  await (await token.transfer(recipient, TRANSFER_AMOUNT)).wait();
  console.log(`  recipient balance: ${fmt(await token.balanceOf(recipient))}`);

  console.log(`\n> approve ${recipient} to spend 10 M42 on my behalf`);
  await (await token.approve(recipient, APPROVE_AMOUNT)).wait();
  console.log(`  allowance: ${fmt(await token.allowance(holder.address, recipient))}`);

  console.log(`\n> burn 1 M42`);
  await (await token.burn(BURN_AMOUNT)).wait();
  console.log(`  total supply: ${fmt(await token.totalSupply())}`);
}

run(main);
