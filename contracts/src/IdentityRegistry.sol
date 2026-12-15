// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title IdentityRegistry: links a wallet to an ML-DSA-44 public key
/// @notice The key is published in the event log and its hash is stored. Signatures made with it
///         (proofs of possession) are checked off-chain by anyone, using the published key.
///         Verifying ML-DSA in the EVM is not done here because of its gas cost.
contract IdentityRegistry {
    uint256 public constant MLDSA44_PK_BYTES = 1312;

    struct Identity {
        bytes32 keyHash; // keccak256 of the ML-DSA-44 public key
        uint64 registeredAt;
        uint32 version; // increases on every rotation
    }

    mapping(address => Identity) public identityOf;

    event IdentityRegistered(address indexed wallet, bytes32 indexed keyHash, uint32 version, bytes publicKey);
    event IdentityRevoked(address indexed wallet, bytes32 indexed keyHash);

    error BadKeyLength();
    error NoIdentity();

    function register(bytes calldata publicKey) external {
        if (publicKey.length != MLDSA44_PK_BYTES) revert BadKeyLength();
        Identity storage id = identityOf[msg.sender];
        id.keyHash = keccak256(publicKey);
        id.registeredAt = uint64(block.timestamp);
        id.version += 1;
        emit IdentityRegistered(msg.sender, id.keyHash, id.version, publicKey);
    }

    function revoke() external {
        Identity storage id = identityOf[msg.sender];
        if (id.keyHash == bytes32(0)) revert NoIdentity();
        emit IdentityRevoked(msg.sender, id.keyHash);
        id.keyHash = bytes32(0);
    }

    function hasIdentity(address wallet) external view returns (bool) {
        return identityOf[wallet].keyHash != bytes32(0);
    }
}
