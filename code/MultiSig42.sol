// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/*
 * MultiSig42 — bonus part
 * -----------------------
 * A minimal "M-of-N" multisignature wallet.
 *
 * - N addresses are "signers" (fixed at deployment).
 * - A transaction (target contract + calldata + value) is proposed by a signer.
 * - Other signers confirm it on-chain.
 * - Once `threshold` (M) confirmations are reached, any signer can execute it.
 *
 * Once this contract is the owner of the Mulhouse42 token, onlyOwner
 * functions (mint, pause, unpause, transferOwnership) can only run after
 * M signers agreed: one stolen private key is no longer enough.
 */
contract MultiSig42 {
    /// @notice One proposed action.
    struct Transaction {
        address target;        // contract (or address) to call
        uint256 value;         // native coins (ETH) to send with the call
        bytes data;            // encoded function call, e.g. mint(alice, 100)
        bool executed;         // true once executed: cannot run twice
        uint256 confirmations; // how many signers confirmed so far
    }

    address[] public signers;
    mapping(address => bool) public isSigner;
    uint256 public immutable threshold;

    Transaction[] public transactions;
    /// @dev transactionId => signer => has confirmed
    mapping(uint256 => mapping(address => bool)) public hasConfirmed;

    event Submitted(uint256 indexed txId, address indexed proposer, address indexed target, uint256 value, bytes data);
    event Confirmed(uint256 indexed txId, address indexed signer);
    event Revoked(uint256 indexed txId, address indexed signer);
    event Executed(uint256 indexed txId, address indexed executor);
    event Deposit(address indexed sender, uint256 amount);

    modifier onlySigner() {
        require(isSigner[msg.sender], "MultiSig42: not a signer");
        _;
    }

    modifier txExists(uint256 txId) {
        require(txId < transactions.length, "MultiSig42: unknown transaction");
        _;
    }

    modifier notExecuted(uint256 txId) {
        require(!transactions[txId].executed, "MultiSig42: already executed");
        _;
    }

    /// @param initialSigners list of unique, non-zero addresses
    /// @param requiredConfirmations M, between 1 and the number of signers
    constructor(address[] memory initialSigners, uint256 requiredConfirmations) {
        require(initialSigners.length > 0, "MultiSig42: no signers");
        require(
            requiredConfirmations > 0 && requiredConfirmations <= initialSigners.length,
            "MultiSig42: invalid threshold"
        );
        for (uint256 i = 0; i < initialSigners.length; i++) {
            address signer = initialSigners[i];
            require(signer != address(0), "MultiSig42: zero address");
            require(!isSigner[signer], "MultiSig42: duplicate signer");
            isSigner[signer] = true;
            signers.push(signer);
        }
        threshold = requiredConfirmations;
    }

    /// @notice Lets the wallet receive ETH (useful if a call needs value).
    receive() external payable {
        emit Deposit(msg.sender, msg.value);
    }

    /// @notice Propose a new transaction. The proposer automatically confirms it.
    /// @return txId identifier of the new transaction
    function submit(address target, uint256 value, bytes calldata data)
        external
        onlySigner
        returns (uint256 txId)
    {
        require(target != address(0), "MultiSig42: zero target");
        txId = transactions.length;
        transactions.push(Transaction({target: target, value: value, data: data, executed: false, confirmations: 0}));
        emit Submitted(txId, msg.sender, target, value, data);
        _confirm(txId);
    }

    /// @notice Approve a pending transaction.
    function confirm(uint256 txId) external onlySigner txExists(txId) notExecuted(txId) {
        _confirm(txId);
    }

    /// @notice Withdraw your approval while the transaction is still pending.
    function revoke(uint256 txId) external onlySigner txExists(txId) notExecuted(txId) {
        require(hasConfirmed[txId][msg.sender], "MultiSig42: not confirmed");
        hasConfirmed[txId][msg.sender] = false;
        transactions[txId].confirmations -= 1;
        emit Revoked(txId, msg.sender);
    }

    /// @notice Run the transaction once enough signers confirmed it.
    function execute(uint256 txId) external onlySigner txExists(txId) notExecuted(txId) {
        Transaction storage txn = transactions[txId];
        require(txn.confirmations >= threshold, "MultiSig42: not enough confirmations");

        // Mark as executed BEFORE the external call (checks-effects-interactions):
        // a malicious target cannot re-enter and execute it a second time.
        txn.executed = true;

        (bool success, bytes memory result) = txn.target.call{value: txn.value}(txn.data);
        if (!success) {
            // Bubble up the revert reason of the target (e.g. "cap exceeded").
            assembly {
                revert(add(result, 32), mload(result))
            }
        }
        emit Executed(txId, msg.sender);
    }

    function getSigners() external view returns (address[] memory) {
        return signers;
    }

    function transactionCount() external view returns (uint256) {
        return transactions.length;
    }

    function _confirm(uint256 txId) private {
        require(!hasConfirmed[txId][msg.sender], "MultiSig42: already confirmed");
        hasConfirmed[txId][msg.sender] = true;
        transactions[txId].confirmations += 1;
        emit Confirmed(txId, msg.sender);
    }
}
