// Hardhat configuration.
// Solidity sources live in ./code, everything deployment-related in ./deployment.
require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config({ path: __dirname + "/deployment/.env" });

// Private keys come from deployment/.env (never committed). Signer 2 and 3
// are only needed for the multisig bonus. Empty or placeholder values ("0x...")
// are ignored, so tests still run; scripts then explain which key is missing.
const isPrivateKey = (key) => /^0x[0-9a-fA-F]{64}$/.test(key || "");
const accounts = [
  process.env.PRIVATE_KEY,
  process.env.SIGNER2_PRIVATE_KEY,
  process.env.SIGNER3_PRIVATE_KEY,
].filter(isPrivateKey);

module.exports = {
  solidity: {
    version: "0.8.28",
    settings: { optimizer: { enabled: true, runs: 200 } },
  },
  paths: {
    sources: "./code",
    tests: "./deployment/test",
    cache: "./deployment/cache",
    artifacts: "./deployment/artifacts",
  },
  networks: {
    // Main target: Ethereum Sepolia testnet.
    sepolia: {
      url: process.env.SEPOLIA_RPC || "https://sepolia.gateway.tenderly.co",
      chainId: 11155111,
      accounts,
    },
    // Alternative: BNB Smart Chain testnet (same contracts, change --network).
    bscTestnet: {
      url: process.env.BSC_TESTNET_RPC || "https://bsc-testnet-rpc.publicnode.com",
      chainId: 97,
      accounts,
    },
  },
  // One Etherscan API v2 key works for Sepolia Etherscan and BscScan (https://etherscan.io/myapikey).
  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY || "",
  },
  sourcify: { enabled: false },
};
