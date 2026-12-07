// Deploys the Mulhouse42 token. The deployer becomes owner and receives the initial supply.
// Usage: npx hardhat run deployment/scripts/1-deploy-token.js --network sepolia
const { ethers, network } = require("hardhat");
const { saveAddresses, explorer } = require("./common");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log(`Network : ${network.name}`);
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Balance : ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} native coin`);

  const token = await ethers.deployContract("Mulhouse42", [deployer.address]);
  await token.waitForDeployment();
  await token.deploymentTransaction().wait(2); // let public RPC nodes catch up
  const address = await token.getAddress();

  saveAddresses({ token: address });
  console.log(`\nMulhouse42 (M42) deployed at ${address}`);
  console.log(`Explorer: ${explorer(address)}`);
  console.log(`\nVerify the source code with:\n  npx hardhat verify --network ${network.name} ${address} ${deployer.address}`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
