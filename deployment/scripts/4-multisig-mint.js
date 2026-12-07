// BONUS demo: mint tokens through the multisig (signer 1 proposes, signer 2 confirms, execute).
// Usage: AMOUNT=1000 RECIPIENT=0x... npx hardhat run deployment/scripts/4-multisig-mint.js --network sepolia
const { ethers } = require("hardhat");
const {
  requireSigners, requireBalance, getDeployed, parseAddress, parseAmount, UsageError, run,
} = require("./common");
const { submitAndGetId } = require("./multisig-helpers");

async function main() {
  const [signer1, signer2] = await requireSigners(2);
  await requireBalance(signer1);
  await requireBalance(signer2);
  const token = await getDeployed("Mulhouse42", "token", "1-deploy-token.js");
  const multisig = await getDeployed("MultiSig42", "multisig", "3-deploy-multisig.js");
  const tokenAddress = await token.getAddress();
  const multisigAddress = await multisig.getAddress();

  const recipient = parseAddress(process.env.RECIPIENT || signer1.address, "RECIPIENT");
  const amount = parseAmount(process.env.AMOUNT || "1000", "AMOUNT");

  // Check every precondition before sending anything.
  if ((await token.owner()) !== multisigAddress) {
    throw new UsageError(`the multisig ${multisigAddress} is not the token owner. Run 3-deploy-multisig.js first.`);
  }
  for (const signer of [signer1, signer2]) {
    if (!(await multisig.isSigner(signer.address))) {
      throw new UsageError(`${signer.address} is not a signer of this multisig`);
    }
  }
  const room = (await token.cap()) - (await token.totalSupply());
  if (amount > room) {
    throw new UsageError(`minting ${ethers.formatUnits(amount, 18)} M42 would exceed the cap (only ${ethers.formatUnits(room, 18)} left)`);
  }
  if (await token.paused()) throw new UsageError("the token is paused: minting is blocked until unpause()");

  // Direct mint by a single signer must fail: the multisig is the owner.
  try {
    await token.connect(signer1).mint.staticCall(recipient, amount);
    throw new UsageError("direct mint unexpectedly allowed");
  } catch (error) {
    if (error instanceof UsageError) throw error;
    console.log("Direct mint by signer 1 alone: REJECTED (not owner) as expected");
  }

  const before = await token.balanceOf(recipient);
  const data = token.interface.encodeFunctionData("mint", [recipient, amount]);

  const txId = await submitAndGetId(multisig.connect(signer1), tokenAddress, data);
  console.log(`Tx #${txId} mint submitted by signer 1 (1/${await multisig.threshold()})`);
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

run(main);
