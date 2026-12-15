// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// Formal rules for the Gate, proved with Halmos for ALL inputs (not sampled):
//   halmos --contract GateRules
import {Test} from "forge-std/Test.sol";
import {Gate} from "../../src/Gate.sol";
import {TesseraVault} from "../../src/TesseraVault.sol";
import {Sentinel} from "../../src/Sentinel.sol";
import {HashSig} from "../../src/HashSig.sol";

/// Exposes the Gate's rules with settings chosen by the prover.
contract GateHarness is Gate {
    bool public frozenFlag;
    function _isFrozen() internal view override returns (bool) { return frozenFlag; }
    function setFrozen(bool f) external { frozenFlag = f; }
    function setLeaseRaw(address a, uint64 expiry, uint64 day, uint128 cap, uint128 spent) external { leases[a] = Lease(expiry, day, cap, spent); }
    function setTokenRaw(address a, address t, uint64 day, uint128 cap, uint128 spent) external { tokenCaps[a][t] = TokenCap(day, cap, spent); }
    function setTarget(address t, bool v) external { allowedTarget[t] = v; }
    function setRecipient(address r, bool v) external { allowedRecipient[r] = v; }
}

/// A contract that accepts any call, so only the Gate's own checks can refuse.
contract Sink { fallback() external payable {} receive() external payable {} }

contract GateRules is Test {
    GateHarness g;
    Sink sink;
    address constant AGENT = address(0xA6E);

    function setUp() public {
        g = new GateHarness();
        sink = new Sink();
        vm.deal(address(g), type(uint128).max);
    }

    function _call(address target, uint256 value, bytes memory data) internal returns (bool ok) {
        vm.prank(AGENT);
        (ok,) = address(g).call(abi.encodeCall(Gate.agentCall, (target, value, data)));
    }

    /// Rule 1: an address with no lease can never act.
    function check_noLeaseNoAction(uint256 value, bytes4 sel, bool listed) public {
        g.setTarget(address(sink), listed);
        g.setRecipient(address(sink), listed);
        assert(!_call(address(sink), value, abi.encodePacked(sel)));
        assert(!_call(address(sink), value, ""));
    }

    /// Rule 2: once the lease has expired, every call is refused.
    function check_expiredLeaseRefused(uint64 expiry, uint256 value) public {
        vm.assume(expiry > 0 && block.timestamp >= expiry);
        g.setLeaseRaw(AGENT, expiry, 0, type(uint128).max, 0);
        g.setRecipient(address(sink), true);
        assert(!_call(address(sink), value, ""));
    }

    /// Rule 3: while the vault is frozen, every call is refused.
    function check_frozenRefusesAll(uint256 value, bytes4 sel) public {
        g.setLeaseRaw(AGENT, type(uint64).max, 0, type(uint128).max, 0);
        g.setTarget(address(sink), true);
        g.setRecipient(address(sink), true);
        g.setFrozen(true);
        assert(!_call(address(sink), value, ""));
        assert(!_call(address(sink), value, abi.encodePacked(sel)));
    }

    /// Rule 4: ETH can only go to a listed recipient.
    function check_ethOnlyToListed(uint256 value) public {
        g.setLeaseRaw(AGENT, type(uint64).max, 0, type(uint128).max, 0);
        g.setRecipient(address(sink), false);
        assert(!_call(address(sink), value, ""));
    }

    /// Rule 5: a contract call only reaches a listed target.
    function check_callOnlyToListedTarget(bytes4 sel, uint256 value) public {
        g.setLeaseRaw(AGENT, type(uint64).max, 0, type(uint128).max, 0);
        g.setTarget(address(sink), false);
        assert(!_call(address(sink), value, abi.encodePacked(sel, bytes32(0), bytes32(0))));
    }

    /// Rule 6: after any accepted call, today's ETH spending never exceeds the cap.
    function check_ethCapHolds(uint128 cap, uint128 spent, uint256 value) public {
        vm.assume(spent <= cap);
        uint64 today = uint64(block.timestamp / 1 days);
        g.setLeaseRaw(AGENT, type(uint64).max, today, cap, spent);
        g.setRecipient(address(sink), true);
        bool ok = _call(address(sink), value, "");
        (,, uint128 c, uint128 s) = g.leases(AGENT);
        assert(s <= c);
        if (ok) assert(uint256(spent) + value <= cap);
    }

    /// Rule 7: an ERC-20 transfer goes only to a listed recipient.
    function check_tokenTransferOnlyToListed(address to, uint256 amount) public {
        vm.assume(to != address(sink));
        g.setLeaseRaw(AGENT, type(uint64).max, 0, type(uint128).max, 0);
        g.setTarget(address(sink), true);
        g.setTokenRaw(AGENT, address(sink), uint64(block.timestamp / 1 days), type(uint128).max, 0);
        g.setRecipient(to, false);
        assert(!_call(address(sink), 0, abi.encodeWithSelector(0xa9059cbb, to, amount)));
    }

    /// Rule 8: token moves never exceed the agent's daily cap for that token.
    function check_tokenCapHolds(uint128 cap, uint128 spent, uint256 amount, uint8 kind) public {
        vm.assume(spent <= cap);
        bytes4 sel = kind % 4 == 0 ? bytes4(0xa9059cbb) : kind % 4 == 1 ? bytes4(0x095ea7b3) : kind % 4 == 2 ? bytes4(0x39509351) : bytes4(0x23b872dd);
        g.setLeaseRaw(AGENT, type(uint64).max, 0, type(uint128).max, 0);
        g.setTarget(address(sink), true);
        g.setRecipient(address(sink), true);
        g.setTokenRaw(AGENT, address(sink), uint64(block.timestamp / 1 days), cap, spent);
        bytes memory data = sel == bytes4(0x23b872dd)
            ? abi.encodeWithSelector(sel, address(g), address(sink), amount)
            : abi.encodeWithSelector(sel, address(sink), amount);
        bool ok = _call(address(sink), 0, data);
        (, uint128 c, uint128 s) = g.tokenCaps(AGENT, address(sink));
        assert(s <= c);
        if (ok) assert(uint256(spent) + amount <= cap);
    }

    /// Rule 9: with no token cap set, an agent can never move that token.
    function check_tokenBlockedByDefault(uint256 amount, uint8 kind) public {
        vm.assume(amount > 0);
        bytes4 sel = kind % 3 == 0 ? bytes4(0xa9059cbb) : kind % 3 == 1 ? bytes4(0x095ea7b3) : bytes4(0x39509351);
        g.setLeaseRaw(AGENT, type(uint64).max, 0, type(uint128).max, 0);
        g.setTarget(address(sink), true);
        g.setRecipient(address(sink), true);
        assert(!_call(address(sink), 0, abi.encodeWithSelector(sel, address(sink), amount)));
    }
}

contract VaultRules is Test {
    TesseraVault v;
    address constant OWNER = address(0x0E0);

    function setUp() public {
        address[] memory a = new address[](0);
        uint96[] memory b = new uint96[](0);
        uint8[] memory l = new uint8[](0);
        v = new TesseraVault(OWNER, bytes32(uint256(1)), new Sentinel(a, b, l), 0);
    }

    /// Rule 10: nobody but the owner can send an owner command, whatever the signature.
    function check_onlyOwnerCommands(address caller, uint8 op, bytes calldata args, HashSig.Sig calldata sig) public {
        vm.assume(caller != OWNER && op <= 11);
        vm.prank(caller);
        (bool ok,) = address(v).call(abi.encodeCall(TesseraVault.command, (TesseraVault.Op(op), args, sig)));
        assert(!ok);
    }

    /// Rule 11: a recovery can never finish when none was proposed.
    function check_noRecoveryWithoutProposal(address caller) public {
        vm.prank(caller);
        (bool ok,) = address(v).call(abi.encodeCall(TesseraVault.executeRecovery, ()));
        assert(!ok);
        assert(v.owner() == OWNER);
    }

    /// Rule 12: only a guardian can propose a recovery (none are set, so nobody can).
    function check_onlyGuardiansPropose(address caller, address newOwner, bytes32 root) public {
        vm.prank(caller);
        (bool ok,) = address(v).call(abi.encodeCall(TesseraVault.proposeRecovery, (newOwner, root)));
        assert(!ok);
    }

    /// Rule 13: nobody can freeze a vault while its Sentinel is quiet.
    function check_noFreezeWhileQuiet(address caller) public {
        vm.prank(caller);
        (bool ok,) = address(v).call(abi.encodeCall(TesseraVault.freeze, ()));
        assert(!ok);
        assert(!v.frozen());
    }
}
