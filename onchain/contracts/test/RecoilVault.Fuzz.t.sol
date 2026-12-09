// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {RecoilVault} from "../RecoilVault.sol";
import {MockERC20} from "../test-helpers/MockERC20.sol";
import {RecoilVaultTestBase} from "./RecoilVault.Base.t.sol";

contract RecoilVaultFuzzTest is RecoilVaultTestBase {
    function _credit(uint256 amount) internal {
        bytes32 sid = keccak256(abi.encode("credit", amount));
        _open(sid, amount);
        _voucher(sid, amount, 1);
    }

    function testFuzz_WithdrawSplit(uint256 amount) public {
        amount = bound(amount, 1, 1_000_000_000);
        _credit(amount);
        vm.prank(creator);
        vault.withdrawCreatorEarnings();

        uint256 fee = (amount * 500) / 10_000;
        assertEq(usdc.balanceOf(treasury), fee, "fee == balance*500/10000");
        assertEq(usdc.balanceOf(creator), amount - fee, "payout");
        assertEq(usdc.balanceOf(creator) + usdc.balanceOf(treasury), amount, "payout+fee==balance");
        assertEq(vault.creatorBalances(creator), 0);
        if (amount < 20) assertEq(fee, 0);
    }

    function testFuzz_SettleCallsCreditsCountTimesSnapshotPrice(uint256 count, uint256 newPrice) public {
        count = bound(count, 1, MAX_SPEND / PRICE);
        newPrice = bound(newPrice, 1, type(uint128).max);
        _openDefault();
        vm.prank(creator);
        vault.updateEndpoint(EP, newPrice, true);
        _calls(SID, count);
        assertEq(vault.getSession(SID).spent, count * PRICE);
        assertEq(vault.creatorBalances(creator), count * PRICE);
    }

    function testFuzz_SettleCallsOverspendReverts(uint256 count) public {
        count = bound(count, MAX_SPEND / PRICE + 1, type(uint256).max);
        _openDefault();
        vm.prank(settler);
        vm.expectRevert();
        vault.settleCalls(SID, count, RCPT);
        assertEq(vault.getSession(SID).spent, 0);
    }

    function testFuzz_VoucherCreditsDeltaOnly(uint256 callCount, uint256 cum, uint256 nonce) public {
        callCount = bound(callCount, 0, MAX_SPEND / PRICE - 1);
        _openDefault();
        if (callCount > 0) _calls(SID, callCount);
        uint256 spent = callCount * PRICE;
        cum = bound(cum, spent + 1, MAX_SPEND);
        nonce = bound(nonce, 1, type(uint128).max);
        _voucher(SID, cum, nonce);
        assertEq(vault.getSession(SID).spent, cum);
        assertEq(vault.creatorBalances(creator), cum);
        assertEq(vault.sessionNonces(SID), nonce);
    }

    function testFuzz_VoucherOverCapReverts(uint256 cum) public {
        cum = bound(cum, MAX_SPEND + 1, type(uint256).max);
        _openDefault();
        bytes memory sig = _sign(buyerPk, SID, cum, 1);
        vm.prank(settler);
        vm.expectRevert();
        vault.settleWithVoucher(SID, cum, 1, RCPT, sig);
    }

    function testFuzz_VoucherTamperedAmountReverts(uint256 signed_, uint256 submitted) public {
        signed_ = bound(signed_, 1, MAX_SPEND);
        submitted = bound(submitted, 1, MAX_SPEND);
        vm.assume(signed_ != submitted);
        _openDefault();
        bytes memory sig = _sign(buyerPk, SID, signed_, 1);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.InvalidSignature.selector);
        vault.settleWithVoucher(SID, submitted, 1, RCPT, sig);
    }

    function testFuzz_RefundPlusSpentEqualsDeposit(uint256 maxSpend, uint256 spendPct) public {
        maxSpend = bound(maxSpend, 1, 900_000_000);
        spendPct = bound(spendPct, 0, 100);
        bytes32 sid = keccak256("fz");
        _open(sid, maxSpend);
        uint256 cum = (maxSpend * spendPct) / 100;
        if (cum > 0) _voucher(sid, cum, 1);

        uint256 before = usdc.balanceOf(buyer);
        vm.prank(buyer);
        vault.refundSession(sid);
        assertEq(usdc.balanceOf(buyer) - before, maxSpend - cum);
        assertEq(usdc.balanceOf(address(vault)), cum);
        assertEq(vault.creatorBalances(creator), cum);
    }

    function testFuzz_SettlementWindow(uint256 dt) public {
        _openDefault();
        dt = bound(dt, 0, 3 days);
        skip(dt);
        vm.prank(settler);
        if (dt >= TTL) vm.expectRevert(RecoilVault.SessionExpired.selector);
        vault.settleCalls(SID, 1, RCPT);
    }
}

/// Bounded action surface driving random multi-actor sequences.
contract RecoilVaultHandler is Test {
    RecoilVault public vault;
    MockERC20 public usdc;
    address public settler;

    address[3] internal buyers;
    uint256[3] internal buyerPks;
    address[2] public creators;
    bytes32[2] internal eps;
    bytes32[] public sessionIds;
    uint256 internal ctr;

    constructor(RecoilVault _vault, MockERC20 _usdc, address _settler) {
        vault = _vault;
        usdc = _usdc;
        settler = _settler;
        for (uint256 i; i < 3; i++) {
            (buyers[i], buyerPks[i]) = makeAddrAndKey(string.concat("hbuyer", vm.toString(i)));
        }
        for (uint256 i; i < 2; i++) {
            creators[i] = makeAddr(string.concat("hcreator", vm.toString(i)));
            eps[i] = keccak256(abi.encode("hep", i));
            vm.prank(creators[i]);
            vault.registerEndpoint(eps[i], 1_000 + i * 500);
        }
    }

    function sessionCount() external view returns (uint256) {
        return sessionIds.length;
    }

    function create(uint256 seed, uint256 amount, uint256 ttl) external {
        address b = buyers[seed % 3];
        bytes32 ep = eps[(seed / 3) % 2];
        amount = bound(amount, 1, 1e9);
        ttl = bound(ttl, 1, 5 days);
        bytes32 sid = keccak256(abi.encode("hs", ctr++));
        usdc.mint(b, amount);
        vm.startPrank(b);
        usdc.approve(address(vault), amount);
        vault.createSession(sid, ep, amount, uint64(block.timestamp + ttl));
        vm.stopPrank();
        sessionIds.push(sid);
    }

    function _pick(uint256 seed) internal view returns (bool ok, bytes32 sid, RecoilVault.Session memory s) {
        if (sessionIds.length == 0) return (false, bytes32(0), s);
        sid = sessionIds[seed % sessionIds.length];
        s = vault.getSession(sid);
        ok = !s.closed && block.timestamp < s.expiresAt;
    }

    function settleCalls(uint256 seed, uint256 count) external {
        (bool ok, bytes32 sid, RecoilVault.Session memory s) = _pick(seed);
        if (!ok) return;
        uint256 maxCalls = (s.maxSpend - s.spent) / vault.sessionPrice(sid);
        if (maxCalls == 0) return;
        count = bound(count, 1, maxCalls);
        vm.prank(settler);
        vault.settleCalls(sid, count, bytes32(0));
    }

    function voucher(uint256 seed, uint256 cumSeed, bool byCreator) external {
        (bool ok, bytes32 sid, RecoilVault.Session memory s) = _pick(seed);
        if (!ok || s.spent >= s.maxSpend) return;
        uint256 cum = bound(cumSeed, s.spent + 1, s.maxSpend);
        uint256 nonce = vault.sessionNonces(sid) + 1;
        uint256 pk;
        for (uint256 i; i < 3; i++) {
            if (buyers[i] == s.buyer) pk = buyerPks[i];
        }
        (uint8 v, bytes32 r, bytes32 sg) = vm.sign(pk, vault.hashVoucher(sid, cum, nonce));
        address caller = byCreator ? vault.getEndpoint(s.endpointId).creator : settler;
        vm.prank(caller);
        vault.settleWithVoucher(sid, cum, nonce, bytes32(0), abi.encodePacked(r, sg, v));
    }

    function refund(uint256 seed) external {
        if (sessionIds.length == 0) return;
        bytes32 sid = sessionIds[seed % sessionIds.length];
        RecoilVault.Session memory s = vault.getSession(sid);
        if (s.closed) return;
        vm.prank(s.buyer);
        vault.refundSession(sid);
    }

    function withdraw(uint256 seed) external {
        address c = creators[seed % 2];
        if (vault.creatorBalances(c) == 0) return;
        vm.prank(c);
        vault.withdrawCreatorEarnings();
    }

    function updatePrice(uint256 seed, uint256 price) external {
        price = bound(price, 1, 1e6);
        vm.prank(creators[seed % 2]);
        vault.updateEndpoint(eps[seed % 2], price, true);
    }

    function warp(uint256 secs) external {
        vm.warp(block.timestamp + bound(secs, 0, 2 days));
    }
}

contract RecoilVaultInvariantTest is RecoilVaultTestBase {
    RecoilVaultHandler internal handler;

    function setUp() public override {
        super.setUp();
        handler = new RecoilVaultHandler(vault, usdc, settler);
        targetContract(address(handler));
    }

    function _liabilities() internal view returns (uint256 total) {
        uint256 n = handler.sessionCount();
        for (uint256 i; i < n; i++) {
            total += vault.getRemainingCap(handler.sessionIds(i));
        }
        for (uint256 i; i < 2; i++) {
            total += vault.creatorBalances(handler.creators(i));
        }
    }

    /// Vault USDC always covers unrefunded session remainders + creator balances.
    function invariant_VaultSolvent() public view {
        assertGe(usdc.balanceOf(address(vault)), _liabilities());
    }

    /// No value is created or leaked: the vault is exactly backed.
    function invariant_VaultExactlyBacked() public view {
        assertEq(usdc.balanceOf(address(vault)), _liabilities());
    }

    function invariant_SpentNeverExceedsMax() public view {
        uint256 n = handler.sessionCount();
        for (uint256 i; i < n; i++) {
            RecoilVault.Session memory s = vault.getSession(handler.sessionIds(i));
            assertLe(s.spent, s.maxSpend);
        }
    }
}
