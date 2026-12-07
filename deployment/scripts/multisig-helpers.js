// Helper for the multisig scripts.

/**
 * Submits a call through the multisig and returns its transaction id,
 * read from the Submitted event (reliable even if someone else submits
 * at the same time, unlike reading transactionCount() beforehand).
 */
async function submitAndGetId(multisigAsSigner, target, data) {
  const receipt = await (await multisigAsSigner.submit(target, 0, data)).wait();
  for (const log of receipt.logs) {
    const parsed = multisigAsSigner.interface.parseLog(log);
    if (parsed && parsed.name === "Submitted") return parsed.args.txId;
  }
  throw new Error("Submitted event not found in the receipt");
}

module.exports = { submitAndGetId };
