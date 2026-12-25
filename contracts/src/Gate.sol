// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title Gate: the rules every agent call must pass
/// @notice Shared by TesseraVault and SubVault. Only the holder of the rules (the vault's owner
///         commands, or a sub-vault's parent) can change them; agents never can.
abstract contract Gate {
    struct Lease {
        uint64 expiry;
        uint64 day;
        uint128 capPerDay;
        uint128 spentToday;
    }

    /// @dev Daily limit for one agent on one token, in the token's smallest unit. 0 = the agent may not move it.
    struct TokenCap {
        uint64 day;
        uint128 capPerDay;
        uint128 spentToday;
    }

    bytes4 internal constant ERC20_TRANSFER = 0xa9059cbb;
    bytes4 internal constant ERC20_APPROVE = 0x095ea7b3;
    bytes4 internal constant ERC20_TRANSFER_FROM = 0x23b872dd;
    bytes4 internal constant ERC20_INCREASE_ALLOWANCE = 0x39509351;

    mapping(address => Lease) public leases;
    mapping(address => bool) public allowedTarget;
    mapping(address => bool) public allowedRecipient;
    /// @notice agent => token => daily cap. Every token movement by an agent counts against it.
    mapping(address => mapping(address => TokenCap)) public tokenCaps;

    event AgentCall(address indexed agent, address indexed target, uint256 value, bytes4 selector);
    event Received(address indexed from, uint256 amount);
    event TokenCapSet(address indexed agent, address indexed token, uint128 capPerDay);

    error IsFrozen();
    error NoLease();
    error LeaseExpired();
    error TargetNotAllowed();
    error RecipientNotAllowed();
    error OverCap();
    error OverTokenCap();
    error CallFailed(bytes reason);

    receive() external payable {
        emit Received(msg.sender, msg.value);
    }

    function _isFrozen() internal view virtual returns (bool);

    function _setTokenCap(address agent, address token, uint128 capPerDay) internal {
        TokenCap storage c = tokenCaps[agent][token];
        c.capPerDay = capPerDay;
        emit TokenCapSet(agent, token, capPerDay);
    }

    function _spendToken(address agent, address token, uint256 amount) internal {
        TokenCap storage c = tokenCaps[agent][token];
        uint64 today = uint64(block.timestamp / 1 days);
        if (c.day != today) {
            c.day = today;
            c.spentToday = 0;
        }
        if (uint256(c.spentToday) + amount > c.capPerDay) revert OverTokenCap();
        c.spentToday += uint128(amount);
    }

    function _setLease(address agent, uint64 expiry, uint128 cap) internal {
        leases[agent] = Lease(expiry, 0, cap, 0);
    }

    /// @notice An agent asks for one call. The Gate checks lease, target, recipient and the daily cap.
    function agentCall(address target, uint256 value, bytes calldata data) external returns (bytes memory ret) {
        if (_isFrozen()) revert IsFrozen();
        Lease storage l = leases[msg.sender];
        if (l.expiry == 0) revert NoLease();
        if (block.timestamp >= l.expiry) revert LeaseExpired();

        bytes4 sel = data.length >= 4 ? bytes4(data[:4]) : bytes4(0);
        if (data.length == 0) {
            // plain ETH transfer: only to listed recipients
            if (!allowedRecipient[target]) revert RecipientNotAllowed();
        } else {
            if (!allowedTarget[target]) revert TargetNotAllowed();
            if (sel == ERC20_TRANSFER || sel == ERC20_APPROVE || sel == ERC20_INCREASE_ALLOWANCE) {
                (address to, uint256 amount) = abi.decode(data[4:], (address, uint256));
                // transfers go only to listed recipients; approvals only to allowed targets
                if (sel == ERC20_TRANSFER ? !allowedRecipient[to] : !allowedTarget[to]) revert RecipientNotAllowed();
                _spendToken(msg.sender, target, amount);
            } else if (sel == ERC20_TRANSFER_FROM) {
                (, address to, uint256 amount) = abi.decode(data[4:], (address, address, uint256));
                if (!allowedRecipient[to]) revert RecipientNotAllowed();
                _spendToken(msg.sender, target, amount);
            }
        }

        uint64 today = uint64(block.timestamp / 1 days);
        if (l.day != today) {
            l.day = today;
            l.spentToday = 0;
        }
        if (uint256(l.spentToday) + value > l.capPerDay) revert OverCap();
        l.spentToday += uint128(value);

        bool ok;
        (ok, ret) = target.call{value: value}(data);
        if (!ok) revert CallFailed(ret);
        emit AgentCall(msg.sender, target, value, sel);
    }
}
