// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {HashSig} from "../src/HashSig.sol";

/// @dev Test-only signer that mirrors the TypeScript SDK. Builds the full 1,024-leaf tree once.
contract HashSigSigner {
    bytes32 public immutable seed;
    bytes32[2048] internal tree; // heap layout: node i has children 2i, 2i+1; leaves at 1024..2047
    bytes32 public root;

    constructor(bytes32 seed_) {
        seed = seed_;
    }

    function sk(uint256 leaf, uint256 i) internal view returns (bytes32) {
        return keccak256(abi.encodePacked(seed, uint32(leaf), uint8(i)));
    }

    function leafHash(uint256 leaf) internal view returns (bytes32) {
        bytes32[67] memory ends;
        for (uint256 i = 0; i < 67; i++) {
            bytes32 x = sk(leaf, i);
            for (uint256 j = 0; j < 15; j++) {
                x = HashSig.step(x, i, j);
            }
            ends[i] = x;
        }
        return keccak256(abi.encodePacked(ends));
    }

    function build() external returns (bytes32) {
        for (uint256 l = 0; l < 1024; l++) {
            tree[1024 + l] = leafHash(l);
        }
        for (uint256 i = 1023; i >= 1; i--) {
            tree[i] = keccak256(abi.encodePacked(tree[2 * i], tree[2 * i + 1]));
        }
        root = tree[1];
        return root;
    }

    function sign(bytes32 d, uint32 leaf) external view returns (HashSig.Sig memory s) {
        s.leaf = leaf;
        uint256 c = HashSig.checksumOf(d);
        for (uint256 i = 0; i < 67; i++) {
            uint256 a = HashSig.nibble(d, i, c);
            bytes32 x = sk(leaf, i);
            for (uint256 j = 0; j < a; j++) {
                x = HashSig.step(x, i, j);
            }
            s.ots[i] = x;
        }
        uint256 node = 1024 + leaf;
        for (uint256 h = 0; h < 10; h++) {
            s.path[h] = tree[node ^ 1];
            node >>= 1;
        }
    }
}
