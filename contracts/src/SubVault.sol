// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Gate} from "./Gate.sol";

interface IParentVault {
    function frozen() external view returns (bool);
}

/// @title SubVault: a vault with no keys of its own
/// @notice Its parent vault is its owner, so every change is an owner command of the parent, signed with
///         both of the parent's keys. Give each agent or strategy its own sub-vault, and a mistake stays
///         inside that sub-vault's funds. It freezes whenever the parent is frozen.
contract SubVault is Gate {
    address public immutable parent;

    error NotParent();

    modifier onlyParent() {
        if (msg.sender != parent) revert NotParent();
        _;
    }

    constructor(address parent_) {
        parent = parent_;
        allowedRecipient[parent_] = true; // agents may always send funds back up
    }

    function _isFrozen() internal view override returns (bool) {
        return IParentVault(parent).frozen();
    }

    function setLease(address agent, uint64 expiry, uint128 capPerDay) external onlyParent {
        _setLease(agent, expiry, capPerDay);
    }

    function setTokenCap(address agent, address token, uint128 capPerDay) external onlyParent {
        _setTokenCap(agent, token, capPerDay);
    }

    function revokeLease(address agent) external onlyParent {
        delete leases[agent];
    }

    function setTarget(address target, bool allowed) external onlyParent {
        allowedTarget[target] = allowed;
    }

    function setRecipient(address recipient, bool allowed) external onlyParent {
        allowedRecipient[recipient] = allowed;
    }

    /// @notice The parent can make any call from the sub-vault, for example to withdraw.
    function execute(address target, uint256 value, bytes calldata data) external onlyParent returns (bytes memory ret) {
        bool ok;
        (ok, ret) = target.call{value: value}(data);
        if (!ok) revert CallFailed(ret);
    }
}

/// @title SubVaultFactory: a vault calls create() (through an owner command) to get a sub-vault
contract SubVaultFactory {
    mapping(address => address[]) internal _subs;
    mapping(address => address) public parentOf;

    event SubVaultCreated(address indexed parent, address indexed subVault, uint256 index);

    function create() external returns (SubVault s) {
        s = new SubVault(msg.sender);
        parentOf[address(s)] = msg.sender;
        _subs[msg.sender].push(address(s));
        emit SubVaultCreated(msg.sender, address(s), _subs[msg.sender].length - 1);
    }

    function subVaultsOf(address parent) external view returns (address[] memory) {
        return _subs[parent];
    }
}
