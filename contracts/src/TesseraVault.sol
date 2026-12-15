// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {HashSig} from "./HashSig.sol";
import {Sentinel} from "./Sentinel.sol";
import {Gate} from "./Gate.sol";

/// @title TesseraVault
/// @notice Funds live here. The owner commands it with two signatures: the ECDSA wallet (msg.sender)
///         and a hash-based post-quantum signature over the command. Agents act through leased keys,
///         and every agent call passes the Gate checks below, which no one can change after deployment
///         except through owner commands.
contract TesseraVault is Gate {
    using HashSig for bytes32;

    // ---- owner commands ----
    enum Op {
        Execute, // (address target, uint256 value, bytes data)
        SetLease, // (address agent, uint64 expiry, uint128 capPerDay)
        RevokeLease, // (address agent)
        SetTarget, // (address target, bool allowed)
        SetRecipient, // (address recipient, bool allowed)
        SetFollowLevel, // (uint8 level)  0 = ignore Sentinel
        Unfreeze, // ()
        RotateRoot, // (bytes32 newRoot)  takes effect immediately; new tree, leaf index resets
        SetGuardians, // (address[] guardians, uint8 threshold, uint32 delaySeconds)  empty list turns recovery off
        CancelRecovery, // ()
        SetGasTank, // (uint128 perCommand, uint128 perDay)  wei; 0 turns refunds off
        SetTokenCap // (address agent, address token, uint128 capPerDay)  token units; 0 blocks the token
    }

    /// @dev A guardian recovery replaces both owner keys. It needs `threshold` guardians, then waits
    ///      `recoveryDelay` seconds, during which the current owner can cancel it with a PQ-signed command.
    struct Recovery {
        address newOwner;
        bytes32 newRoot;
        uint64 readyAt; // 0 until the threshold is reached
        uint8 approvals;
        uint32 round; // increases on every proposal; approvals are per round
    }

    uint256 public constant MAX_GUARDIANS = 10;
    /// @dev Gas spent after the refund is measured: the refund transfer and the transaction's base cost.
    uint256 internal constant REFUND_OVERHEAD = 21_000 + 12_000;
    uint32 public constant MIN_RECOVERY_DELAY = 1 hours;


    address public owner;
    Sentinel public immutable sentinel;

    bytes32 public pqRoot;
    uint32 public nextLeaf;
    uint256 public nonce;
    uint8 public followLevel;
    bool public frozen;


    address[] internal _guardians;
    mapping(address => bool) public isGuardian;
    uint8 public guardianThreshold;
    uint32 public recoveryDelay;
    Recovery public recovery;

    // Gas tank: the vault pays back the owner's gas for owner commands, within limits only the owner sets.
    uint128 public gasTankPerCommand;
    uint128 public gasTankPerDay;
    uint64 public gasTankDay;
    uint128 public gasTankSpentToday;
    mapping(uint32 => mapping(address => bool)) public approvedRecovery;

    event OwnerCommand(uint256 indexed nonce, Op op, uint32 leaf);
    event Frozen(address indexed by, uint8 level);
    event Unfrozen();
    event GuardiansSet(address[] guardians, uint8 threshold, uint32 delay);
    event RecoveryProposed(uint32 indexed round, address indexed by, address newOwner, bytes32 newRoot);
    event RecoveryApproved(uint32 indexed round, address indexed by, uint8 approvals);
    event RecoveryReady(uint32 indexed round, uint64 readyAt);
    event RecoveryCancelled(uint32 indexed round);
    event GasTankSet(uint128 perCommand, uint128 perDay);
    event GasRefunded(address indexed to, uint256 amount);
    event RecoveryExecuted(uint32 indexed round, address newOwner, bytes32 newRoot);

    error NotOwner();
    error BadPQSignature();
    error LeafUsed();
    error SentinelQuiet();
    error NotGuardian();
    error BadGuardians();
    error NoRecovery();
    error AlreadyApproved();
    error NotReady();

    constructor(address owner_, bytes32 pqRoot_, Sentinel sentinel_, uint8 followLevel_) {
        owner = owner_;
        pqRoot = pqRoot_;
        sentinel = sentinel_;
        followLevel = followLevel_;
        allowedRecipient[address(this)] = true;
    }

    function _isFrozen() internal view override returns (bool) {
        return frozen;
    }

    // ------------------------------------------------------------------ owner

    /// @notice The digest the post-quantum key must sign for the next owner command.
    function commandDigest(Op op, bytes calldata args, uint32 leaf) public view returns (bytes32) {
        return keccak256(
            abi.encodePacked("TESSERA-PQ-v1", block.chainid, address(this), nonce, leaf, uint8(op), keccak256(args))
        );
    }

    function command(Op op, bytes calldata args, HashSig.Sig calldata sig) external returns (bytes memory ret) {
        uint256 gasStart = gasleft();
        if (msg.sender != owner) revert NotOwner();
        if (sig.leaf < nextLeaf) revert LeafUsed();
        if (!pqRoot.verify(commandDigest(op, args, sig.leaf), sig)) revert BadPQSignature();
        nextLeaf = sig.leaf + 1;
        emit OwnerCommand(nonce, op, sig.leaf);
        nonce++;

        if (op == Op.Execute) {
            (address target, uint256 value, bytes memory data) = abi.decode(args, (address, uint256, bytes));
            bool ok;
            (ok, ret) = target.call{value: value}(data);
            if (!ok) revert CallFailed(ret);
        } else if (op == Op.SetLease) {
            (address agent, uint64 expiry, uint128 cap) = abi.decode(args, (address, uint64, uint128));
            _setLease(agent, expiry, cap);
        } else if (op == Op.RevokeLease) {
            delete leases[abi.decode(args, (address))];
        } else if (op == Op.SetTarget) {
            (address t, bool a) = abi.decode(args, (address, bool));
            allowedTarget[t] = a;
        } else if (op == Op.SetRecipient) {
            (address r, bool a) = abi.decode(args, (address, bool));
            allowedRecipient[r] = a;
        } else if (op == Op.SetFollowLevel) {
            followLevel = abi.decode(args, (uint8));
        } else if (op == Op.Unfreeze) {
            frozen = false;
            emit Unfrozen();
        } else if (op == Op.RotateRoot) {
            pqRoot = abi.decode(args, (bytes32));
            nextLeaf = 0;
        } else if (op == Op.SetGuardians) {
            (address[] memory g, uint8 t, uint32 d) = abi.decode(args, (address[], uint8, uint32));
            _setGuardians(g, t, d);
        } else if (op == Op.CancelRecovery) {
            _cancelRecovery();
        } else if (op == Op.SetGasTank) {
            (gasTankPerCommand, gasTankPerDay) = abi.decode(args, (uint128, uint128));
            emit GasTankSet(gasTankPerCommand, gasTankPerDay);
        } else if (op == Op.SetTokenCap) {
            (address agent, address token, uint128 cap) = abi.decode(args, (address, address, uint128));
            _setTokenCap(agent, token, cap);
        }
        _refundGas(gasStart);
    }

    /// @dev Pays the owner back for this command's gas, up to the per-command and per-day limits and the
    ///      vault's balance. A failed transfer is ignored, so a refund can never block a command.
    function _refundGas(uint256 gasStart) internal {
        if (gasTankPerCommand == 0) return;
        uint64 today = uint64(block.timestamp / 1 days);
        if (gasTankDay != today) {
            gasTankDay = today;
            gasTankSpentToday = 0;
        }
        uint256 amount = (gasStart - gasleft() + REFUND_OVERHEAD) * tx.gasprice;
        if (amount > gasTankPerCommand) amount = gasTankPerCommand;
        uint256 left = gasTankPerDay > gasTankSpentToday ? gasTankPerDay - gasTankSpentToday : 0;
        if (amount > left) amount = left;
        if (amount > address(this).balance) amount = address(this).balance;
        if (amount == 0) return;
        gasTankSpentToday += uint128(amount);
        (bool ok,) = msg.sender.call{value: amount, gas: 10_000}("");
        if (ok) emit GasRefunded(msg.sender, amount);
        else gasTankSpentToday -= uint128(amount);
    }

    // ------------------------------------------------------------------ guardian recovery

    function guardians() external view returns (address[] memory) {
        return _guardians;
    }

    function _setGuardians(address[] memory g, uint8 t, uint32 d) internal {
        if (g.length > MAX_GUARDIANS) revert BadGuardians();
        if (g.length > 0 && (t == 0 || t > g.length || d < MIN_RECOVERY_DELAY)) revert BadGuardians();
        for (uint256 i = 0; i < _guardians.length; i++) isGuardian[_guardians[i]] = false;
        delete _guardians;
        for (uint256 i = 0; i < g.length; i++) {
            if (g[i] == address(0) || g[i] == owner || isGuardian[g[i]]) revert BadGuardians();
            isGuardian[g[i]] = true;
            _guardians.push(g[i]);
        }
        guardianThreshold = g.length == 0 ? 0 : t;
        recoveryDelay = g.length == 0 ? 0 : d;
        if (recovery.newOwner != address(0)) _cancelRecovery();
        emit GuardiansSet(g, guardianThreshold, recoveryDelay);
    }

    function _cancelRecovery() internal {
        if (recovery.newOwner == address(0)) revert NoRecovery();
        emit RecoveryCancelled(recovery.round);
        recovery.newOwner = address(0);
        recovery.newRoot = bytes32(0);
        recovery.readyAt = 0;
        recovery.approvals = 0;
    }

    /// @notice A guardian proposes new owner keys. Replaces any pending proposal and counts as one approval.
    function proposeRecovery(address newOwner, bytes32 newRoot) external {
        if (!isGuardian[msg.sender]) revert NotGuardian();
        if (newOwner == address(0) || newRoot == bytes32(0) || isGuardian[newOwner]) revert BadGuardians();
        if (recovery.newOwner != address(0)) emit RecoveryCancelled(recovery.round);
        uint32 round = recovery.round + 1;
        recovery = Recovery(newOwner, newRoot, 0, 0, round);
        emit RecoveryProposed(round, msg.sender, newOwner, newRoot);
        _approve(round);
    }

    function approveRecovery(uint32 round) external {
        if (!isGuardian[msg.sender]) revert NotGuardian();
        if (recovery.newOwner == address(0) || recovery.round != round) revert NoRecovery();
        _approve(round);
    }

    function _approve(uint32 round) internal {
        if (approvedRecovery[round][msg.sender]) revert AlreadyApproved();
        approvedRecovery[round][msg.sender] = true;
        recovery.approvals++;
        emit RecoveryApproved(round, msg.sender, recovery.approvals);
        if (recovery.readyAt == 0 && recovery.approvals >= guardianThreshold) {
            recovery.readyAt = uint64(block.timestamp) + recoveryDelay;
            emit RecoveryReady(round, recovery.readyAt);
        }
    }

    /// @notice Anyone may finish a recovery once it has enough approvals and its delay has passed.
    function executeRecovery() external {
        Recovery memory r = recovery;
        if (r.newOwner == address(0)) revert NoRecovery();
        if (r.readyAt == 0 || block.timestamp < r.readyAt) revert NotReady();
        owner = r.newOwner;
        pqRoot = r.newRoot;
        nextLeaf = 0;
        recovery.newOwner = address(0);
        recovery.newRoot = bytes32(0);
        recovery.readyAt = 0;
        recovery.approvals = 0;
        emit RecoveryExecuted(r.round, r.newOwner, r.newRoot);
    }

    // ------------------------------------------------------------------ Sentinel

    /// @notice Anyone may freeze the vault once a canary at or above its follow level has tripped.
    function freeze() external {
        if (followLevel == 0 || !sentinel.tripped(followLevel)) revert SentinelQuiet();
        frozen = true;
        emit Frozen(msg.sender, followLevel);
    }
}
