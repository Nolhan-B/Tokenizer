// Constructor arguments of MultiSig42, used by `hardhat verify --constructor-args`.
require("dotenv").config({ path: __dirname + "/../.env" });
const { Wallet } = require("ethers");
const keys = [process.env.PRIVATE_KEY, process.env.SIGNER2_PRIVATE_KEY, process.env.SIGNER3_PRIVATE_KEY];
module.exports = [keys.map((key) => new Wallet(key).address), 2];
