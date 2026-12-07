// Deploys the Mulhouse42 token. The deployer becomes owner and receives the initial supply.
// Usage: npx hardhat run deployment/scripts/1-deploy-token.js --network sepolia
const { ethers, network } = require("hardhat");
const { saveAddresses, explorer, confirmations, requireSigners, requireBalance, run } = require("./common");

async function main() {
  const [deployer] = await requireSigners(1);
  const balance = await requireBalance(deployer);
  console.log(`Network : ${network.name}`);
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Balance : ${ethers.formatEther(balance)} native coin`);

  const token = await ethers.deployContract("Mulhouse42", [deployer.address]);
  await token.waitForDeployment();
  await token.deploymentTransaction().wait(confirmations());
  const address = await token.getAddress();

  saveAddresses({ token: address });
  console.log(`\nMulhouse42 (M42) deployed at ${address}`);
  console.log(`Explorer: ${explorer(address, "token")}`);
  console.log(`\nVerify the source code with:\n  npx hardhat verify --network ${network.name} ${address} ${deployer.address}`);
}

run(main);
