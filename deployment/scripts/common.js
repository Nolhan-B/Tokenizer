// Helpers shared by the scripts: deployed addresses per network, input
// validation, and readable error messages instead of raw stack traces.
const fs = require("fs");
const path = require("path");
const { ethers, network } = require("hardhat");

const FILE = path.join(__dirname, "..", "addresses.json");
const EXPLORERS = { sepolia: "https://sepolia.etherscan.io", bscTestnet: "https://testnet.bscscan.com" };

function readAll() {
  return fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {};
}

function loadAddresses() {
  return readAll()[network.name] || {};
}

function saveAddresses(values) {
  const all = readAll();
  all[network.name] = { ...(all[network.name] || {}), ...values };
  fs.writeFileSync(FILE, JSON.stringify(all, null, 2) + "\n");
}

/** Link to an address (or a token page with kind = "token") on the block explorer. */
function explorer(address, kind = "address") {
  return EXPLORERS[network.name] ? `${EXPLORERS[network.name]}/${kind}/${address}` : address;
}

/** Confirmations to wait after a deployment: 2 on public networks (lets
 *  load-balanced RPC nodes catch up), 1 on local nodes that only mine on demand. */
function confirmations() {
  return ["hardhat", "localhost"].includes(network.name) ? 1 : 2;
}

/** Error meant for the user: printed without a stack trace. */
class UsageError extends Error {}

/** Returns the first `count` signers, or explains which keys are missing. */
async function requireSigners(count) {
  const signers = await ethers.getSigners();
  if (signers.length < count) {
    throw new UsageError(
      `${count} private key(s) needed on network "${network.name}", ${signers.length} found.\n` +
        "Copy deployment/.env.example to deployment/.env and fill in PRIVATE_KEY" +
        (count > 1 ? ", SIGNER2_PRIVATE_KEY and SIGNER3_PRIVATE_KEY." : ".")
    );
  }
  return signers.slice(0, count);
}

/** Checks the signer can pay gas. */
async function requireBalance(signer) {
  const balance = await ethers.provider.getBalance(signer.address);
  if (balance === 0n) {
    throw new UsageError(`${signer.address} has no native coin on "${network.name}" to pay gas: use a faucet first.`);
  }
  return balance;
}

/** Loads a contract saved in addresses.json and checks code really exists there. */
async function getDeployed(contractName, key, hint) {
  const address = loadAddresses()[key];
  if (!address) {
    throw new UsageError(`No ${contractName} recorded for network "${network.name}". Run ${hint} first.`);
  }
  if ((await ethers.provider.getCode(address)) === "0x") {
    throw new UsageError(`No contract at ${address} on "${network.name}" (wrong network or node restarted?). Run ${hint} again.`);
  }
  return ethers.getContractAt(contractName, address);
}

/** Validates an address given in an environment variable. */
function parseAddress(value, name) {
  if (!ethers.isAddress(value)) throw new UsageError(`${name} is not a valid address: "${value}"`);
  return ethers.getAddress(value);
}

/** Validates a positive token amount ("1000", "0.5") and converts it to units. */
function parseAmount(value, name) {
  let units;
  try {
    units = ethers.parseUnits(value, 18);
  } catch {
    throw new UsageError(`${name} is not a valid number: "${value}"`);
  }
  if (units <= 0n) throw new UsageError(`${name} must be greater than 0`);
  return units;
}

/** Runs a script and turns any failure into a short, readable message. */
function run(main) {
  main().catch((error) => {
    if (error instanceof UsageError) {
      console.error(`\nError: ${error.message}`);
    } else {
      // Revert reason or custom error from the contract, or network error.
      const reason = error.reason || error.revert?.name || error.shortMessage || error.message;
      console.error(`\nTransaction or network error: ${reason}`);
    }
    process.exitCode = 1;
  });
}

module.exports = {
  loadAddresses, saveAddresses, explorer, confirmations, UsageError,
  requireSigners, requireBalance, getDeployed, parseAddress, parseAmount, run,
};
