// BONUS: deploys MultiSig42 (2-of-3) and makes it the owner of the token.
// Needs PRIVATE_KEY, SIGNER2_PRIVATE_KEY and SIGNER3_PRIVATE_KEY in deployment/.env.
// Usage: npx hardhat run deployment/scripts/3-deploy-multisig.js --network sepolia
const { ethers, network } = require("hardhat");
const { loadAddresses, saveAddresses, explorer } = require("./common");

const THRESHOLD = 2;
const GAS_FUNDING = ethers.parseEther("0.005"); // test ETH sent to signer 2 so it can pay gas

async function main() {
  const [signer1, signer2, signer3] = await ethers.getSigners();
  if (!signer3) throw new Error("3 private keys are required (see deployment/.env.example)");
  const token = await ethers.getContractAt("Mulhouse42", loadAddresses().token);
  const tokenAddress = await token.getAddress();

  // 1. Deploy the multisig.
  const signers = [signer1.address, signer2.address, signer3.address];
  const multisig = await ethers.deployContract("MultiSig42", [signers, THRESHOLD]);
  await multisig.waitForDeployment();
  await multisig.deploymentTransaction().wait(2); // let public RPC nodes catch up
  const multisigAddress = await multisig.getAddress();
  saveAddresses({ multisig: multisigAddress });
  console.log(`MultiSig42 (${THRESHOLD}-of-${signers.length}) deployed at ${multisigAddress}`);

  // 2. Signer 2 will confirm on-chain, so it needs a little gas money.
  if ((await ethers.provider.getBalance(signer2.address)) < GAS_FUNDING) {
    await (await signer1.sendTransaction({ to: signer2.address, value: GAS_FUNDING })).wait();
    console.log(`Funded signer 2 with ${ethers.formatEther(GAS_FUNDING)} for gas`);
  }

  // 3. Ownable2Step, step 1: current owner nominates the multisig.
  await (await token.connect(signer1).transferOwnership(multisigAddress)).wait();
  console.log(`Pending owner: ${await token.pendingOwner()}`);

  // 4. Step 2: the multisig accepts, which itself needs 2 of 3 signatures.
  const data = token.interface.encodeFunctionData("acceptOwnership");
  const txId = await multisig.transactionCount();
  await (await multisig.connect(signer1).submit(tokenAddress, 0, data)).wait();
  console.log(`Tx #${txId} acceptOwnership submitted by signer 1 (1/${THRESHOLD})`);
  await (await multisig.connect(signer2).confirm(txId)).wait();
  console.log(`Tx #${txId} confirmed by signer 2 (2/${THRESHOLD})`);
  await (await multisig.connect(signer1).execute(txId)).wait();

  console.log(`\nToken owner is now: ${await token.owner()}`);
  console.log(`Explorer: ${explorer(multisigAddress)}`);
  console.log(`\nVerify with:\n  npx hardhat verify --network ${network.name} ${multisigAddress} --constructor-args deployment/scripts/multisig-args.js`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
