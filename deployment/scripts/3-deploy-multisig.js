// BONUS: deploys MultiSig42 (2-of-3) and makes it the owner of the token.
// Needs PRIVATE_KEY, SIGNER2_PRIVATE_KEY and SIGNER3_PRIVATE_KEY in deployment/.env.
// Usage: npx hardhat run deployment/scripts/3-deploy-multisig.js --network sepolia
const { ethers, network } = require("hardhat");
const {
  saveAddresses, explorer, confirmations, requireSigners, requireBalance, getDeployed, UsageError, run,
} = require("./common");
const { submitAndGetId } = require("./multisig-helpers");

const THRESHOLD = 2;
const GAS_FUNDING = ethers.parseEther("0.005"); // test ETH sent to signer 2 so it can pay gas

async function main() {
  const [signer1, signer2, signer3] = await requireSigners(3);
  await requireBalance(signer1);
  const token = await getDeployed("Mulhouse42", "token", "1-deploy-token.js");
  const tokenAddress = await token.getAddress();

  // Only the current owner can hand over ownership: check before spending gas.
  const currentOwner = await token.owner();
  if (currentOwner !== signer1.address) {
    throw new UsageError(`the token owner is ${currentOwner}, not signer 1 (${signer1.address}). Already handed to a multisig?`);
  }
  const signerAddresses = [signer1.address, signer2.address, signer3.address];
  if (new Set(signerAddresses).size !== signerAddresses.length) {
    throw new UsageError("the 3 private keys must be different");
  }

  // 1. Deploy the multisig.
  const multisig = await ethers.deployContract("MultiSig42", [signerAddresses, THRESHOLD]);
  await multisig.waitForDeployment();
  await multisig.deploymentTransaction().wait(confirmations());
  const multisigAddress = await multisig.getAddress();
  saveAddresses({ multisig: multisigAddress });
  console.log(`MultiSig42 (${THRESHOLD}-of-${signerAddresses.length}) deployed at ${multisigAddress}`);

  // 2. Signer 2 will confirm on-chain, so it needs a little gas money.
  if ((await ethers.provider.getBalance(signer2.address)) < GAS_FUNDING) {
    await (await signer1.sendTransaction({ to: signer2.address, value: GAS_FUNDING })).wait();
    console.log(`Funded signer 2 with ${ethers.formatEther(GAS_FUNDING)} for gas`);
  }

  // 3. Ownable2Step, step 1: current owner nominates the multisig.
  await (await token.connect(signer1).transferOwnership(multisigAddress)).wait();
  console.log(`Pending owner: ${multisigAddress}`);

  // 4. Step 2: the multisig accepts, which itself needs 2 of 3 signatures.
  const data = token.interface.encodeFunctionData("acceptOwnership");
  const txId = await submitAndGetId(multisig.connect(signer1), tokenAddress, data);
  console.log(`Tx #${txId} acceptOwnership submitted by signer 1 (1/${THRESHOLD})`);
  await (await multisig.connect(signer2).confirm(txId)).wait();
  console.log(`Tx #${txId} confirmed by signer 2 (2/${THRESHOLD})`);
  await (await multisig.connect(signer1).execute(txId)).wait();

  console.log(`\nToken owner is now: ${await token.owner()}`);
  console.log(`Explorer: ${explorer(multisigAddress)}`);
  console.log(`\nVerify with:\n  npx hardhat verify --network ${network.name} ${multisigAddress} --constructor-args deployment/scripts/multisig-args.js`);
}

run(main);
