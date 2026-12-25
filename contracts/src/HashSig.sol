// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title HashSig: a stateful hash-based signature (Winternitz one-time keys under a Merkle tree)
/// @notice Security rests only on keccak256, so a quantum computer running Shor's algorithm
///         does not help an attacker. Each leaf (one-time key) must be used once; the vault
///         enforces this with a strictly increasing leaf index.
/// Parameters: n = 32 bytes, w = 16, 64 message nibbles + 3 checksum nibbles = 67 chains,
/// tree height 10 = 1,024 signatures per root.
library HashSig {
    uint256 internal constant CHAINS = 67;
    uint256 internal constant HEIGHT = 10;
    uint256 internal constant W1 = 15; // w - 1

    struct Sig {
        uint32 leaf;
        bytes32[67] ots;
        bytes32[10] path;
    }

    /// @dev One step of chain `i` at position `j`.
    function step(bytes32 x, uint256 i, uint256 j) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(x, uint8(i), uint8(j)));
    }

    /// @dev Message nibble for chain i (64 message nibbles, high nibble first, then 3 checksum nibbles).
    function nibble(bytes32 d, uint256 i, uint256 checksum) internal pure returns (uint256) {
        if (i < 64) return (uint256(d) >> (4 * (63 - i))) & 0xF;
        return (checksum >> (4 * (66 - i))) & 0xF;
    }

    function checksumOf(bytes32 d) internal pure returns (uint256 c) {
        for (uint256 i = 0; i < 64; i++) {
            c += W1 - ((uint256(d) >> (4 * (63 - i))) & 0xF);
        }
    }

    /// @notice Rebuild the Merkle root implied by `sig` over digest `d`.
    function recoverRoot(bytes32 d, Sig calldata sig) internal pure returns (bytes32 node) {
        uint256 c = checksumOf(d);
        bytes32[67] memory ends;
        for (uint256 i = 0; i < CHAINS; i++) {
            uint256 a = nibble(d, i, c);
            bytes32 x = sig.ots[i];
            for (uint256 j = a; j < W1; j++) {
                x = step(x, i, j);
            }
            ends[i] = x;
        }
        node = keccak256(abi.encodePacked(ends));
        uint256 idx = sig.leaf;
        for (uint256 h = 0; h < HEIGHT; h++) {
            node = (idx & 1) == 0
                ? keccak256(abi.encodePacked(node, sig.path[h]))
                : keccak256(abi.encodePacked(sig.path[h], node));
            idx >>= 1;
        }
    }

    function verify(bytes32 root, bytes32 d, Sig calldata sig) internal pure returns (bool) {
        return sig.leaf < (1 << HEIGHT) && recoverRoot(d, sig) == root;
    }
}
