// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {Sentinel} from "../src/Sentinel.sol";
import {TesseraFactory} from "../src/TesseraFactory.sol";
import {QuantumCheck, ITesseraFactory, ISubVaultFactory} from "../src/QuantumCheck.sol";

/// Deploys a Sentinel with one copper canary, plus the two contracts that point at it.
/// Canaries are fixed at deployment, so changing them means redeploying these three.
/// Env: PRIVATE_KEY, CANARY, CANARY_BASELINE (wei), SUB_VAULT_FACTORY (the existing one, kept as is).
contract RedeploySentinel is Script {
    function run() external {
        address canary = vm.envAddress("CANARY");
        uint256 baseline = vm.envUint("CANARY_BASELINE");
        require(baseline > 0 && canary.balance >= baseline, "canary not funded");
        address subs = vm.envAddress("SUB_VAULT_FACTORY");
        require(subs.code.length > 0, "no sub-vault factory");

        address[] memory a = new address[](1);
        uint96[] memory b = new uint96[](1);
        uint8[] memory l = new uint8[](1);
        (a[0], b[0], l[0]) = (canary, uint96(baseline), 1);

        vm.startBroadcast(vm.envUint("PRIVATE_KEY"));
        Sentinel sentinel = new Sentinel(a, b, l);
        TesseraFactory factory = new TesseraFactory(sentinel);
        QuantumCheck qc = new QuantumCheck(ITesseraFactory(address(factory)), ISubVaultFactory(subs));
        vm.stopBroadcast();

        console2.log("Sentinel      ", address(sentinel));
        console2.log("TesseraFactory", address(factory));
        console2.log("QuantumCheck  ", address(qc));
    }
}
