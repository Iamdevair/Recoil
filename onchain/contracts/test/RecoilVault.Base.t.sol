// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {RecoilVault} from "../RecoilVault.sol";
import {MockERC20} from "../test-helpers/MockERC20.sol";

abstract contract RecoilVaultTestBase is Test {
    RecoilVault internal vault;
    MockERC20 internal usdc;

    address internal owner = makeAddr("owner");
    address internal treasury = makeAddr("treasury");
    address internal settler = makeAddr("settler");
    address internal creator = makeAddr("creator");
    address internal creator2 = makeAddr("creator2");
    address internal stranger = makeAddr("stranger");
    address internal buyer;
    uint256 internal buyerPk;

    bytes32 internal constant EP = keccak256("endpoint-1");
    bytes32 internal constant EP2 = keccak256("endpoint-2");
    bytes32 internal constant SID = keccak256("session-1");
    bytes32 internal constant RCPT = keccak256("receipt");

    uint256 internal constant PRICE = 1_000; // 0.001 USDC
    uint256 internal constant MAX_SPEND = 1_000_000; // 1 USDC
    uint256 internal constant TTL = 1 days;

    function setUp() public virtual {
        (buyer, buyerPk) = makeAddrAndKey("buyer");
        usdc = new MockERC20("Mock USDC", "mUSDC", 6);
        vm.prank(owner);
        vault = new RecoilVault(address(usdc), treasury, settler);

        usdc.mint(buyer, 1_000_000_000);
        vm.prank(buyer);
        usdc.approve(address(vault), type(uint256).max);

        vm.prank(creator);
        vault.registerEndpoint(EP, PRICE);
    }

    function _expiry() internal view returns (uint64) {
        return uint64(block.timestamp + TTL);
    }

    function _open(bytes32 sid, uint256 maxSpend) internal {
        vm.prank(buyer);
        vault.createSession(sid, EP, maxSpend, _expiry());
    }

    function _openDefault() internal {
        _open(SID, MAX_SPEND);
    }

    function _sign(uint256 pk, bytes32 sid, uint256 cum, uint256 nonce) internal view returns (bytes memory) {
        bytes32 digest = vault.hashVoucher(sid, cum, nonce);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    function _voucher(bytes32 sid, uint256 cum, uint256 nonce) internal {
        bytes memory sig = _sign(buyerPk, sid, cum, nonce);
        vm.prank(settler);
        vault.settleWithVoucher(sid, cum, nonce, RCPT, sig);
    }

    function _calls(bytes32 sid, uint256 n) internal {
        vm.prank(settler);
        vault.settleCalls(sid, n, RCPT);
    }
}
