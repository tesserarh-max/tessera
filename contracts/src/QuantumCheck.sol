// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface ITesseraFactory {
    function isVault(address) external view returns (bool);
}

interface ISubVaultFactory {
    function parentOf(address) external view returns (address);
}

interface ITesseraVault {
    function pqRoot() external view returns (bytes32);
    function nextLeaf() external view returns (uint32);
    function frozen() external view returns (bool);
    function guardianThreshold() external view returns (uint8);
    function followLevel() external view returns (uint8);
}

/// @title QuantumCheck: is this address controlled by post-quantum keys?
/// @notice A public, read-only answer any contract or app can use, for example to accept funds only from
///         post-quantum-locked treasuries. No owner, no state.
contract QuantumCheck {
    ITesseraFactory public immutable factory;
    ISubVaultFactory public immutable subFactory;

    struct Status {
        bool isTesseraVault; // made by the factory, or a sub-vault of one
        bool pqLocked; // owner commands need a hash-based signature
        address controller; // the vault whose keys rule (itself, or the parent of a sub-vault)
        uint32 pqSignaturesLeft;
        bool frozen;
        uint8 guardianThreshold; // 0 = no guardian recovery
        uint8 sentinelLevel; // 0 = does not follow the Sentinel
    }

    constructor(ITesseraFactory factory_, ISubVaultFactory subFactory_) {
        factory = factory_;
        subFactory = subFactory_;
    }

    function isPostQuantumLocked(address account) external view returns (bool) {
        return status(account).pqLocked;
    }

    function status(address account) public view returns (Status memory s) {
        address v = account;
        if (!factory.isVault(v)) {
            v = address(subFactory) == address(0) ? address(0) : subFactory.parentOf(account);
            if (v == address(0) || !factory.isVault(v)) return s;
        }
        ITesseraVault t = ITesseraVault(v);
        uint32 used = t.nextLeaf();
        s.isTesseraVault = true;
        s.controller = v;
        s.pqLocked = t.pqRoot() != bytes32(0) && used < 1024;
        s.pqSignaturesLeft = used >= 1024 ? 0 : 1024 - used;
        s.frozen = t.frozen();
        s.guardianThreshold = t.guardianThreshold();
        s.sentinelLevel = t.followLevel();
    }
}
