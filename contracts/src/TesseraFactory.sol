// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {TesseraVault} from "./TesseraVault.sol";
import {Sentinel} from "./Sentinel.sol";

/// @title TesseraFactory: deploys vaults at predictable addresses
contract TesseraFactory {
    Sentinel public immutable sentinel;
    mapping(address => bool) public isVault;
    uint256 public vaultCount;

    event VaultCreated(address indexed vault, address indexed owner, bytes32 pqRoot, uint8 followLevel);

    constructor(Sentinel sentinel_) {
        sentinel = sentinel_;
    }

    function create(bytes32 pqRoot, uint8 followLevel, bytes32 salt) external returns (TesseraVault v) {
        v = new TesseraVault{salt: keccak256(abi.encode(msg.sender, salt))}(msg.sender, pqRoot, sentinel, followLevel);
        isVault[address(v)] = true;
        vaultCount++;
        emit VaultCreated(address(v), msg.sender, pqRoot, followLevel);
    }

    function predict(address owner, bytes32 pqRoot, uint8 followLevel, bytes32 salt) external view returns (address) {
        bytes32 h = keccak256(
            abi.encodePacked(
                bytes1(0xff),
                address(this),
                keccak256(abi.encode(owner, salt)),
                keccak256(
                    abi.encodePacked(type(TesseraVault).creationCode, abi.encode(owner, pqRoot, sentinel, followLevel))
                )
            )
        );
        return address(uint160(uint256(h)));
    }
}
