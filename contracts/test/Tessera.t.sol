// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Gate} from "../src/Gate.sol";
import {SubVault, SubVaultFactory} from "../src/SubVault.sol";
import {QuantumCheck, ITesseraFactory, ISubVaultFactory} from "../src/QuantumCheck.sol";
import {Test} from "forge-std/Test.sol";
import {HashSig} from "../src/HashSig.sol";
import {Sentinel} from "../src/Sentinel.sol";
import {TesseraVault} from "../src/TesseraVault.sol";
import {TesseraFactory} from "../src/TesseraFactory.sol";
import {IdentityRegistry} from "../src/IdentityRegistry.sol";
import {TSRA} from "../src/TSRA.sol";
import {HashSigSigner} from "./HashSigSigner.sol";

contract Sink {
    uint256 public hits;

    function poke() external payable {
        hits++;
    }
}

contract TesseraTest is Test {
    HashSigSigner signer;
    Sentinel sentinel;
    TesseraFactory factory;
    TesseraVault vault;
    Sink sink;
    address owner = makeAddr("owner");
    address agent = makeAddr("agent");
    address friend = makeAddr("friend");
    address canary = makeAddr("canary");
    bytes32 root;

    function setUp() public {
        signer = new HashSigSigner(keccak256("test seed"));
        root = signer.build();
        vm.deal(canary, 1 ether);
        address[] memory a = new address[](1);
        a[0] = canary;
        uint96[] memory b = new uint96[](1);
        b[0] = 1 ether;
        uint8[] memory l = new uint8[](1);
        l[0] = 1;
        sentinel = new Sentinel(a, b, l);
        factory = new TesseraFactory(sentinel);
        vm.prank(owner);
        vault = factory.create(root, 1, bytes32("v1"));
        vm.deal(address(vault), 10 ether);
        sink = new Sink();
    }

    function cmd(TesseraVault.Op op, bytes memory args, uint32 leaf) internal {
        bytes32 d = vault.commandDigest(op, args, leaf);
        HashSig.Sig memory s = signer.sign(d, leaf);
        vm.prank(owner);
        vault.command(op, args, s);
    }

    // ---------------------------------------------------------------- factory

    function test_FactoryPredictsAddress() public view {
        assertEq(factory.predict(owner, root, 1, bytes32("v1")), address(vault));
        assertTrue(factory.isVault(address(vault)));
        assertEq(vault.owner(), owner);
        assertEq(vault.pqRoot(), root);
    }

    // ---------------------------------------------------------------- owner commands

    function test_OwnerExecuteWithBothKeys() public {
        cmd(TesseraVault.Op.Execute, abi.encode(friend, 1 ether, bytes("")), 0);
        assertEq(friend.balance, 1 ether);
        assertEq(vault.nextLeaf(), 1);
        assertEq(vault.nonce(), 1);
    }

    function test_RejectsWrongECDSASender() public {
        bytes memory args = abi.encode(friend, 1 ether, bytes(""));
        HashSig.Sig memory s = signer.sign(vault.commandDigest(TesseraVault.Op.Execute, args, 0), 0);
        vm.prank(friend);
        vm.expectRevert(TesseraVault.NotOwner.selector);
        vault.command(TesseraVault.Op.Execute, args, s);
    }

    function test_RejectsBadPQSignature() public {
        bytes memory args = abi.encode(friend, 1 ether, bytes(""));
        HashSig.Sig memory s = signer.sign(vault.commandDigest(TesseraVault.Op.Execute, args, 0), 0);
        s.ots[5] = bytes32(uint256(s.ots[5]) ^ 1);
        vm.prank(owner);
        vm.expectRevert(TesseraVault.BadPQSignature.selector);
        vault.command(TesseraVault.Op.Execute, args, s);
    }

    function test_RejectsSignatureForDifferentArgs() public {
        bytes memory signed = abi.encode(friend, 1 ether, bytes(""));
        bytes memory sent = abi.encode(friend, 9 ether, bytes(""));
        HashSig.Sig memory s = signer.sign(vault.commandDigest(TesseraVault.Op.Execute, signed, 0), 0);
        vm.prank(owner);
        vm.expectRevert(TesseraVault.BadPQSignature.selector);
        vault.command(TesseraVault.Op.Execute, sent, s);
    }

    function test_RejectsLeafReuse() public {
        cmd(TesseraVault.Op.SetFollowLevel, abi.encode(uint8(2)), 3);
        bytes memory args = abi.encode(uint8(1));
        HashSig.Sig memory s = signer.sign(vault.commandDigest(TesseraVault.Op.SetFollowLevel, args, 3), 3);
        vm.prank(owner);
        vm.expectRevert(TesseraVault.LeafUsed.selector);
        vault.command(TesseraVault.Op.SetFollowLevel, args, s);
    }

    // ---------------------------------------------------------------- the Gate

    function _lease() internal {
        cmd(TesseraVault.Op.SetLease, abi.encode(agent, uint64(block.timestamp + 30 days), uint128(2 ether)), 0);
        cmd(TesseraVault.Op.SetTarget, abi.encode(address(sink), true), 1);
        cmd(TesseraVault.Op.SetRecipient, abi.encode(friend, true), 2);
    }

    function test_AgentCallsAllowedTargetWithinCap() public {
        _lease();
        vm.prank(agent);
        vault.agentCall(address(sink), 1 ether, abi.encodeCall(Sink.poke, ()));
        assertEq(sink.hits(), 1);
        assertEq(address(sink).balance, 1 ether);
    }

    function test_AgentBlockedOverCap() public {
        _lease();
        vm.startPrank(agent);
        vault.agentCall(friend, 1.5 ether, "");
        vm.expectRevert(Gate.OverCap.selector);
        vault.agentCall(friend, 1 ether, "");
        vm.stopPrank();
    }

    function test_CapResetsNextDay() public {
        _lease();
        vm.prank(agent);
        vault.agentCall(friend, 2 ether, "");
        vm.warp(block.timestamp + 1 days);
        vm.prank(agent);
        vault.agentCall(friend, 2 ether, "");
        assertEq(friend.balance, 4 ether);
    }

    function test_AgentBlockedUnknownRecipient() public {
        _lease();
        vm.prank(agent);
        vm.expectRevert(Gate.RecipientNotAllowed.selector);
        vault.agentCall(makeAddr("stranger"), 0.1 ether, "");
    }

    function test_AgentBlockedUnknownTarget() public {
        _lease();
        Sink other = new Sink();
        vm.prank(agent);
        vm.expectRevert(Gate.TargetNotAllowed.selector);
        vault.agentCall(address(other), 0, abi.encodeCall(Sink.poke, ()));
    }

    function test_AgentTokenTransferOnlyToListed() public {
        _lease();
        TSRA t = new TSRA(address(vault));
        cmd(TesseraVault.Op.SetTarget, abi.encode(address(t), true), 3);
        cmd(TesseraVault.Op.SetTokenCap, abi.encode(agent, address(t), uint128(10e18)), 4);
        vm.startPrank(agent);
        vault.agentCall(address(t), 0, abi.encodeCall(TSRA.transfer, (friend, 5e18)));
        assertEq(t.balanceOf(friend), 5e18);
        vm.expectRevert(Gate.RecipientNotAllowed.selector);
        vault.agentCall(address(t), 0, abi.encodeCall(TSRA.transfer, (makeAddr("thief"), 5e18)));
        vm.stopPrank();
    }

    function test_TokenCapBlocksByDefaultAndLimitsPerDay() public {
        _lease();
        TSRA t = new TSRA(address(vault));
        address dex = makeAddr("dex");
        cmd(TesseraVault.Op.SetTarget, abi.encode(address(t), true), 3);
        cmd(TesseraVault.Op.SetTarget, abi.encode(dex, true), 4);
        vm.startPrank(agent);
        // no cap set: the token cannot move at all
        vm.expectRevert(Gate.OverTokenCap.selector);
        vault.agentCall(address(t), 0, abi.encodeCall(TSRA.transfer, (friend, 1)));
        vm.stopPrank();
        cmd(TesseraVault.Op.SetTokenCap, abi.encode(agent, address(t), uint128(10e18)), 5);
        vm.startPrank(agent);
        vault.agentCall(address(t), 0, abi.encodeCall(TSRA.transfer, (friend, 6e18)));
        // approvals count too
        vm.expectRevert(Gate.OverTokenCap.selector);
        vault.agentCall(address(t), 0, abi.encodeCall(TSRA.approve, (dex, 5e18)));
        vault.agentCall(address(t), 0, abi.encodeCall(TSRA.approve, (dex, 4e18)));
        vm.expectRevert(Gate.OverTokenCap.selector);
        vault.agentCall(address(t), 0, abi.encodeCall(TSRA.transfer, (friend, 1)));
        vm.stopPrank();
        // next day the budget is back
        vm.warp(block.timestamp + 1 days);
        vm.prank(agent);
        vault.agentCall(address(t), 0, abi.encodeCall(TSRA.transfer, (friend, 10e18)));
        assertEq(t.balanceOf(friend), 16e18);
        // the cap is per agent: another leased agent starts at zero
        address agent2 = makeAddr("agent2");
        cmd(TesseraVault.Op.SetLease, abi.encode(agent2, uint64(block.timestamp + 1 days), uint128(1 ether)), 6);
        vm.prank(agent2);
        vm.expectRevert(Gate.OverTokenCap.selector);
        vault.agentCall(address(t), 0, abi.encodeCall(TSRA.transfer, (friend, 1)));
    }

    function test_LeaseExpiresAndRevokes() public {
        _lease();
        vm.warp(block.timestamp + 31 days);
        vm.prank(agent);
        vm.expectRevert(Gate.LeaseExpired.selector);
        vault.agentCall(friend, 1, "");
        cmd(TesseraVault.Op.RevokeLease, abi.encode(agent), 3);
        vm.prank(agent);
        vm.expectRevert(Gate.NoLease.selector);
        vault.agentCall(friend, 1, "");
    }

    // ---------------------------------------------------------------- Sentinel

    function test_FreezeOnlyAfterCanaryTrips() public {
        _lease();
        vm.expectRevert(TesseraVault.SentinelQuiet.selector);
        vault.freeze();
        vm.expectRevert(Sentinel.NotTripped.selector);
        sentinel.trip(0);

        vm.deal(canary, 0); // a forged ECDSA signature drained the canary
        sentinel.trip(0);
        assertTrue(sentinel.tripped(1));

        vm.prank(makeAddr("anyone"));
        vault.freeze();
        vm.prank(agent);
        vm.expectRevert(Gate.IsFrozen.selector);
        vault.agentCall(friend, 1, "");

        // owner still moves funds and alone unfreezes
        cmd(TesseraVault.Op.Execute, abi.encode(owner, 1 ether, bytes("")), 3);
        cmd(TesseraVault.Op.Unfreeze, "", 4);
        assertFalse(vault.frozen());
    }

    function test_RotateRoot() public {
        HashSigSigner s2 = new HashSigSigner(keccak256("second"));
        bytes32 r2 = s2.build();
        cmd(TesseraVault.Op.RotateRoot, abi.encode(r2), 7);
        assertEq(vault.pqRoot(), r2);
        assertEq(vault.nextLeaf(), 0);
        bytes memory args = abi.encode(uint8(0));
        HashSig.Sig memory s = s2.sign(vault.commandDigest(TesseraVault.Op.SetFollowLevel, args, 0), 0);
        vm.prank(owner);
        vault.command(TesseraVault.Op.SetFollowLevel, args, s);
        assertEq(vault.followLevel(), 0);
    }

    // ---------------------------------------------------------------- registry & token

    function test_IdentityRegistry() public {
        IdentityRegistry reg = new IdentityRegistry();
        bytes memory pk = new bytes(1312);
        pk[0] = 0x42;
        vm.prank(friend);
        reg.register(pk);
        (bytes32 h,, uint32 v) = reg.identityOf(friend);
        assertEq(h, keccak256(pk));
        assertEq(v, 1);
        vm.prank(friend);
        reg.revoke();
        assertFalse(reg.hasIdentity(friend));
        vm.expectRevert(IdentityRegistry.BadKeyLength.selector);
        reg.register(new bytes(32));
    }

    function test_TokenFixedSupplyAndBurn() public {
        TSRA t = new TSRA(friend);
        assertEq(t.totalSupply(), 1_000_000_000e18);
        vm.prank(friend);
        t.burn(1e18);
        assertEq(t.totalSupply(), 1_000_000_000e18 - 1e18);
    }

    function test_GasOfOwnerCommand() public {
        bytes memory args = abi.encode(friend, 1 ether, bytes(""));
        HashSig.Sig memory s = signer.sign(vault.commandDigest(TesseraVault.Op.Execute, args, 0), 0);
        vm.prank(owner);
        uint256 g = gasleft();
        vault.command(TesseraVault.Op.Execute, args, s);
        emit log_named_uint("owner command gas", g - gasleft());
    }

    // ---------------------------------------------------------------- guardian recovery

    address g1 = makeAddr("g1");
    address g2 = makeAddr("g2");
    address g3 = makeAddr("g3");
    address newOwner = makeAddr("newOwner");

    function _guardians2of3(uint32 leaf) internal {
        address[] memory g = new address[](3);
        (g[0], g[1], g[2]) = (g1, g2, g3);
        cmd(TesseraVault.Op.SetGuardians, abi.encode(g, uint8(2), uint32(2 days)), leaf);
    }

    function test_RecoveryReplacesBothKeysAfterDelay() public {
        _guardians2of3(0);
        assertEq(vault.guardians().length, 3);
        HashSigSigner s2 = new HashSigSigner(keccak256("new seed"));
        bytes32 root2 = s2.build();
        vm.prank(g1);
        vault.proposeRecovery(newOwner, root2);
        (,, uint64 readyAt,, uint32 round) = vault.recovery();
        assertEq(readyAt, 0);
        vm.prank(g2);
        vault.approveRecovery(round);
        vm.expectRevert(TesseraVault.NotReady.selector);
        vault.executeRecovery();
        vm.warp(block.timestamp + 2 days);
        vault.executeRecovery();
        assertEq(vault.owner(), newOwner);
        assertEq(vault.pqRoot(), root2);
        assertEq(vault.nextLeaf(), 0);
        // the new keys work, the old ones do not
        bytes memory args = abi.encode(uint8(2));
        HashSig.Sig memory sig = s2.sign(vault.commandDigest(TesseraVault.Op.SetFollowLevel, args, 0), 0);
        vm.prank(newOwner);
        vault.command(TesseraVault.Op.SetFollowLevel, args, sig);
        assertEq(vault.followLevel(), 2);
        HashSig.Sig memory old = signer.sign(vault.commandDigest(TesseraVault.Op.SetFollowLevel, args, 1), 1);
        vm.prank(owner);
        vm.expectRevert(TesseraVault.NotOwner.selector);
        vault.command(TesseraVault.Op.SetFollowLevel, args, old);
    }

    function test_OwnerCancelsRecovery() public {
        _guardians2of3(0);
        vm.prank(g1);
        vault.proposeRecovery(newOwner, keccak256("x"));
        (,,,, uint32 round) = vault.recovery();
        vm.prank(g2);
        vault.approveRecovery(round);
        cmd(TesseraVault.Op.CancelRecovery, "", 1);
        vm.warp(block.timestamp + 3 days);
        vm.expectRevert(TesseraVault.NoRecovery.selector);
        vault.executeRecovery();
        assertEq(vault.owner(), owner);
    }

    function test_RecoveryNeedsGuardiansAndThreshold() public {
        _guardians2of3(0);
        vm.prank(friend);
        vm.expectRevert(TesseraVault.NotGuardian.selector);
        vault.proposeRecovery(newOwner, keccak256("x"));
        vm.prank(g1);
        vault.proposeRecovery(newOwner, keccak256("x"));
        (,,,, uint32 round) = vault.recovery();
        vm.prank(g1);
        vm.expectRevert(TesseraVault.AlreadyApproved.selector);
        vault.approveRecovery(round);
        vm.warp(block.timestamp + 30 days);
        vm.expectRevert(TesseraVault.NotReady.selector);
        vault.executeRecovery();
    }

    function test_SetGuardiansValidates() public {
        address[] memory g = new address[](2);
        (g[0], g[1]) = (g1, g1);
        bytes memory args = abi.encode(g, uint8(1), uint32(2 days));
        HashSig.Sig memory s = signer.sign(vault.commandDigest(TesseraVault.Op.SetGuardians, args, 0), 0);
        vm.prank(owner);
        vm.expectRevert(TesseraVault.BadGuardians.selector);
        vault.command(TesseraVault.Op.SetGuardians, args, s);
        g[1] = g2;
        args = abi.encode(g, uint8(3), uint32(2 days)); // threshold above count
        s = signer.sign(vault.commandDigest(TesseraVault.Op.SetGuardians, args, 0), 0);
        vm.prank(owner);
        vm.expectRevert(TesseraVault.BadGuardians.selector);
        vault.command(TesseraVault.Op.SetGuardians, args, s);
        args = abi.encode(g, uint8(1), uint32(10 minutes)); // delay too short
        s = signer.sign(vault.commandDigest(TesseraVault.Op.SetGuardians, args, 0), 0);
        vm.prank(owner);
        vm.expectRevert(TesseraVault.BadGuardians.selector);
        vault.command(TesseraVault.Op.SetGuardians, args, s);
    }

    // ---------------------------------------------------------------- gas tank

    function test_GasTankRefundsOwnerWithinLimits() public {
        cmd(TesseraVault.Op.SetGasTank, abi.encode(uint128(0.001 ether), uint128(0.0015 ether)), 0);
        vm.txGasPrice(1 gwei);
        uint256 b0 = owner.balance;
        cmd(TesseraVault.Op.SetFollowLevel, abi.encode(uint8(2)), 1);
        uint256 r1 = owner.balance - b0;
        assertGt(r1, 0.0002 ether); // roughly the command's gas at 1 gwei
        assertLe(r1, 0.001 ether);
        vm.txGasPrice(100 gwei); // expensive: capped per command
        cmd(TesseraVault.Op.SetFollowLevel, abi.encode(uint8(1)), 2);
        uint256 r2 = owner.balance - b0 - r1;
        assertLe(r2, 0.001 ether);
        assertEq(vault.gasTankSpentToday(), r1 + r2);
        assertLe(r1 + r2, 0.0015 ether); // daily cap holds
        vm.warp(block.timestamp + 1 days);
        cmd(TesseraVault.Op.SetFollowLevel, abi.encode(uint8(2)), 3);
        assertLe(vault.gasTankSpentToday(), 0.001 ether); // new day, new budget
    }

    function test_GasTankOffByDefault() public {
        vm.txGasPrice(1 gwei);
        uint256 b0 = owner.balance;
        cmd(TesseraVault.Op.SetFollowLevel, abi.encode(uint8(2)), 0);
        assertEq(owner.balance, b0);
    }

    // ---------------------------------------------------------------- sub-vaults and QuantumCheck

    function test_SubVaultIsolatesAnAgent() public {
        SubVaultFactory sf = new SubVaultFactory();
        cmd(TesseraVault.Op.Execute, abi.encode(address(sf), uint256(0), abi.encodeCall(SubVaultFactory.create, ())), 0);
        SubVault sub = SubVault(payable(sf.subVaultsOf(address(vault))[0]));
        assertEq(sub.parent(), address(vault));
        // fund it and set a lease, both through owner commands of the parent
        cmd(TesseraVault.Op.Execute, abi.encode(address(sub), uint256(1 ether), bytes("")), 1);
        cmd(TesseraVault.Op.Execute, abi.encode(address(sub), uint256(0), abi.encodeCall(SubVault.setLease, (agent, uint64(block.timestamp + 1 days), uint128(0.5 ether)))), 2);
        // the agent can send funds back up to the parent, within the sub-vault's own cap
        vm.prank(agent);
        sub.agentCall(address(vault), 0.4 ether, "");
        assertEq(address(sub).balance, 0.6 ether);
        vm.prank(agent);
        vm.expectRevert(Gate.OverCap.selector);
        sub.agentCall(address(vault), 0.2 ether, "");
        // the agent has no lease on the parent, and nobody but the parent can change the sub-vault
        vm.prank(agent);
        vm.expectRevert(Gate.NoLease.selector);
        vault.agentCall(friend, 1, "");
        vm.prank(owner);
        vm.expectRevert(SubVault.NotParent.selector);
        sub.setLease(agent, uint64(block.timestamp + 9 days), 100 ether);
        vm.prank(owner);
        vm.expectRevert(SubVault.NotParent.selector);
        sub.setTokenCap(agent, address(0xBEEF), 100 ether);
        // the parent sets a token cap on the sub-vault
        cmd(TesseraVault.Op.Execute, abi.encode(address(sub), uint256(0), abi.encodeCall(SubVault.setTokenCap, (agent, address(0xBEEF), uint128(7)))), 3);
        (, uint128 capT,) = sub.tokenCaps(agent, address(0xBEEF));
        assertEq(capT, 7);
        // QuantumCheck sees the sub-vault as controlled by the PQ-locked parent
        QuantumCheck qc = new QuantumCheck(ITesseraFactory(address(factory)), ISubVaultFactory(address(sf)));
        assertTrue(qc.isPostQuantumLocked(address(vault)));
        assertTrue(qc.isPostQuantumLocked(address(sub)));
        assertFalse(qc.isPostQuantumLocked(friend));
        QuantumCheck.Status memory st = qc.status(address(sub));
        assertEq(st.controller, address(vault));
        assertEq(st.pqSignaturesLeft, 1024 - 4);
    }

    function test_SubVaultFreezesWithParent() public {
        SubVaultFactory sf = new SubVaultFactory();
        cmd(TesseraVault.Op.Execute, abi.encode(address(sf), uint256(0), abi.encodeCall(SubVaultFactory.create, ())), 0);
        SubVault sub = SubVault(payable(sf.subVaultsOf(address(vault))[0]));
        vm.deal(address(sub), 1 ether);
        cmd(TesseraVault.Op.Execute, abi.encode(address(sub), uint256(0), abi.encodeCall(SubVault.setLease, (agent, uint64(block.timestamp + 1 days), uint128(1 ether)))), 1);
        vm.deal(canary, 0); // drain the canary: the Sentinel trips
        sentinel.trip(0);
        vault.freeze();
        vm.prank(agent);
        vm.expectRevert(Gate.IsFrozen.selector);
        sub.agentCall(address(vault), 0.1 ether, "");
    }
}
