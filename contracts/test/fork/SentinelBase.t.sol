// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {Sentinel} from "../../src/Sentinel.sol";
import {TesseraFactory} from "../../src/TesseraFactory.sol";
import {TesseraVault} from "../../src/TesseraVault.sol";

/// Runs against the contracts deployed on Base. Skipped unless BASE_RPC is set.
/// BASE_RPC=https://mainnet.base.org forge test --match-path test/fork/SentinelBase.t.sol
contract SentinelBaseForkTest is Test {
    Sentinel constant SENTINEL = Sentinel(0x5161094534D0fb14d726B4cDb00A261164635abb);
    TesseraFactory constant FACTORY = TesseraFactory(0x8c1c6f8D0630A11E25dc1aD08330a1C203BF5ecA);

    function test_DrainedCanaryFreezesVault() public {
        string memory rpc = vm.envOr("BASE_RPC", string(""));
        if (bytes(rpc).length == 0) vm.skip(true);
        vm.createSelectFork(rpc);

        assertEq(SENTINEL.canaryCount(), 1);
        TesseraVault v = TesseraVault(payable(FACTORY.create(bytes32(uint256(1)), 1, bytes32(uint256(2)))));
        assertEq(address(v.sentinel()), address(SENTINEL));

        // Quiet: nobody can trip it or freeze a vault.
        vm.expectRevert(Sentinel.NotTripped.selector);
        SENTINEL.trip(0);
        vm.expectRevert(TesseraVault.SentinelQuiet.selector);
        v.freeze();

        // The canary is spent: anyone can report it, then freeze.
        vm.deal(SENTINEL.canary(0).addr, 0);
        vm.startPrank(address(0xBEEF));
        SENTINEL.trip(0);
        v.freeze();
        assertTrue(v.frozen());
    }
}
