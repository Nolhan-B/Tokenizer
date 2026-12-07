// Small helpers shared by the scripts: remember deployed addresses per network.
const fs = require("fs");
const path = require("path");
const { network } = require("hardhat");

const FILE = path.join(__dirname, "..", "addresses.json");

function loadAddresses() {
  const all = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {};
  return all[network.name] || {};
}

function saveAddresses(values) {
  const all = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {};
  all[network.name] = { ...(all[network.name] || {}), ...values };
  fs.writeFileSync(FILE, JSON.stringify(all, null, 2) + "\n");
}

function explorer(address) {
  const explorers = { sepolia: "https://sepolia.etherscan.io", bscTestnet: "https://testnet.bscscan.com" };
  return explorers[network.name] ? `${explorers[network.name]}/address/${address}` : address;
}

module.exports = { loadAddresses, saveAddresses, explorer };
