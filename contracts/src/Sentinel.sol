// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title Sentinel: canary alarm for ECDSA
/// @notice Each canary is an address whose public key is published and whose private key was
///         destroyed at creation. It holds a bounty. Nobody can move those funds unless ECDSA is
///         broken, so a drop below the recorded baseline proves a forgery. Anyone may report it.
/// @dev No owner, no admin. Canaries are fixed at deployment.
contract Sentinel {
    struct Canary {
        address addr;
        uint96 baseline; // wei the canary held when registered
        uint8 level; // 1 copper, 2 silver, 3 gold
        bool tripped;
    }

    Canary[] internal _canaries;
    uint8 public highestTripped;

    event CanaryTripped(uint256 indexed index, address indexed canary, uint8 level, uint256 balance);

    error NotTripped();
    error AlreadyTripped();
    error BadLevel();

    constructor(address[] memory addrs, uint96[] memory baselines, uint8[] memory levels) {
        require(addrs.length == baselines.length && addrs.length == levels.length, "length");
        for (uint256 i = 0; i < addrs.length; i++) {
            if (levels[i] == 0 || levels[i] > 3) revert BadLevel();
            _canaries.push(Canary(addrs[i], baselines[i], levels[i], false));
        }
    }

    function canaryCount() external view returns (uint256) {
        return _canaries.length;
    }

    function canary(uint256 i) external view returns (Canary memory) {
        return _canaries[i];
    }

    /// @notice Report a canary whose balance fell below its baseline.
    function trip(uint256 i) external {
        Canary storage c = _canaries[i];
        if (c.tripped) revert AlreadyTripped();
        if (c.addr.balance >= c.baseline) revert NotTripped();
        c.tripped = true;
        if (c.level > highestTripped) highestTripped = c.level;
        emit CanaryTripped(i, c.addr, c.level, c.addr.balance);
    }

    /// @notice True once any canary of `level` or higher has been tripped.
    function tripped(uint8 level) external view returns (bool) {
        return level != 0 && highestTripped >= level;
    }
}
