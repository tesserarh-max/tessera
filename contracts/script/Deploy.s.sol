// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {Sentinel} from "../src/Sentinel.sol";
import {TesseraFactory} from "../src/TesseraFactory.sol";
import {IdentityRegistry} from "../src/IdentityRegistry.sol";
import {TSRA} from "../src/TSRA.sol";
import {SubVaultFactory} from "../src/SubVault.sol";
import {QuantumCheck, ITesseraFactory, ISubVaultFactory} from "../src/QuantumCheck.sol";

/// Deploys Sentinel (no canaries unless CANARY is set), the factory, the identity registry and $TSRA.
/// Env: PRIVATE_KEY (deployer), TSRA_RECIPIENT (optional, defaults to deployer),
///      SKIP_TSRA (optional, true to leave $TSRA out), CANARY / CANARY_BASELINE (optional, one copper canary address and its wei baseline).
contract Deploy is Script {
    function run() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(pk);
        address recipient = vm.envOr("TSRA_RECIPIENT", deployer);
        address canary = vm.envOr("CANARY", address(0));

        address[] memory a = new address[](canary == address(0) ? 0 : 1);
        uint96[] memory b = new uint96[](a.length);
        uint8[] memory l = new uint8[](a.length);
        if (canary != address(0)) {
            a[0] = canary;
            b[0] = uint96(vm.envUint("CANARY_BASELINE"));
            l[0] = 1;
        }

        vm.startBroadcast(pk);
        Sentinel sentinel = new Sentinel(a, b, l);
        TesseraFactory factory = new TesseraFactory(sentinel);
        IdentityRegistry registry = new IdentityRegistry();
        address token = vm.envOr("SKIP_TSRA", false) ? address(0) : address(new TSRA(recipient));
        SubVaultFactory subs = new SubVaultFactory();
        QuantumCheck qc = new QuantumCheck(ITesseraFactory(address(factory)), ISubVaultFactory(address(subs)));
        vm.stopBroadcast();

        console2.log("Sentinel        ", address(sentinel));
        console2.log("TesseraFactory  ", address(factory));
        console2.log("IdentityRegistry", address(registry));
        console2.log("TSRA            ", token);
        console2.log("SubVaultFactory ", address(subs));
        console2.log("QuantumCheck    ", address(qc));
    }
}
