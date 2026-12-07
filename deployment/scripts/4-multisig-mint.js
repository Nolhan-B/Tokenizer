// BONUS demo: mint tokens through the multisig (signer 1 proposes, signer 2 confirms, execute).
// Usage: AMOUNT=1000 RECIPIENT=0x... npx hardhat run deployment/scripts/4-multisig-mint.js --network sepolia
const { ethers } = require("hardhat");
const { loadAddresses } = require("./common");

async function main() {
  const [signer1, signer2] = await ethers.getSigners();
  const { token: tokenAddress, multisig: multisigAddress } = loadAddresses();
  const token = await ethers.getContractAt("Mulhouse42", tokenAddress);
  const multisig = await ethers.getContractAt("MultiSig42", multisigAddress);

  const recipient = process.env.RECIPIENT || signer1.address;
  const amount = ethers.parseUnits(process.env.AMOUNT || "1000", 18);

  // Direct mint by a single signer must fail: the multisig is the owner.
  try {
    await token.connect(signer1).mint.staticCall(recipient, amount);
  } catch {
    console.log("Direct mint by signer 1 alone: REJECTED (not owner) as expected");
  }

  const before = await token.balanceOf(recipient);
  const data = token.interface.encodeFunctionData("mint", [recipient, amount]);
  const txId = await multisig.transactionCount();

  await (await multisig.connect(signer1).submit(tokenAddress, 0, data)).wait();
  console.log(`Tx #${txId} mint submitted by signer 1`);
  try {
    await multisig.connect(signer1).execute.staticCall(txId);
  } catch {
    console.log("Execute with only 1 confirmation: REJECTED as expected");
  }
  await (await multisig.connect(signer2).confirm(txId)).wait();
  console.log(`Tx #${txId} confirmed by signer 2`);
  await (await multisig.connect(signer2).execute(txId)).wait();
  console.log(`Tx #${txId} executed`);

  const after = await token.balanceOf(recipient);
  console.log(`\n${recipient} received ${ethers.formatUnits(after - before, 18)} M42`);
  console.log(`Total supply: ${ethers.formatUnits(await token.totalSupply(), 18)} M42`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
