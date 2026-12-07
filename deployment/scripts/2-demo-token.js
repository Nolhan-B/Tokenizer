// Minimal demonstration of the token: read info, transfer, approve, burn.
// Usage: npx hardhat run deployment/scripts/2-demo-token.js --network sepolia
// Optional: RECIPIENT=0x... to send tokens to a specific address (e.g. your MetaMask).
const { ethers } = require("hardhat");
const { loadAddresses } = require("./common");

async function main() {
  const [owner] = await ethers.getSigners();
  const token = await ethers.getContractAt("Mulhouse42", loadAddresses().token);
  const fmt = (v) => `${ethers.formatUnits(v, 18)} M42`;
  const recipient = process.env.RECIPIENT || ethers.Wallet.createRandom().address;

  console.log(`Token      : ${await token.name()} (${await token.symbol()}) at ${await token.getAddress()}`);
  console.log(`Owner      : ${await token.owner()}`);
  console.log(`Supply     : ${fmt(await token.totalSupply())} / cap ${fmt(await token.cap())}`);
  console.log(`My balance : ${fmt(await token.balanceOf(owner.address))}`);

  console.log(`\n> transfer 42 M42 to ${recipient}`);
  await (await token.transfer(recipient, ethers.parseUnits("42", 18))).wait();
  console.log(`  recipient balance: ${fmt(await token.balanceOf(recipient))}`);

  console.log(`\n> approve ${recipient} to spend 10 M42 on my behalf`);
  await (await token.approve(recipient, ethers.parseUnits("10", 18))).wait();
  console.log(`  allowance: ${fmt(await token.allowance(owner.address, recipient))}`);

  console.log(`\n> burn 1 M42`);
  await (await token.burn(ethers.parseUnits("1", 18))).wait();
  console.log(`  total supply: ${fmt(await token.totalSupply())}`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
