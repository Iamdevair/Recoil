// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {RecoilVault} from "../RecoilVault.sol";
import {RecoilVaultTestBase} from "./RecoilVault.Base.t.sol";

/// Minimal ERC-1271 wallet that accepts exactly one pre-approved digest.
contract Wallet1271 {
    bytes32 public approved;

    function approve(bytes32 h) external {
        approved = h;
    }

    function isValidSignature(bytes32 h, bytes calldata) external view returns (bytes4) {
        return h == approved ? bytes4(0x1626ba7e) : bytes4(0xffffffff);
    }

    function exec(address target, bytes calldata data) external returns (bytes memory) {
        (bool ok, bytes memory ret) = target.call(data);
        require(ok, "exec failed");
        return ret;
    }
}

contract RecoilVaultSettleTest is RecoilVaultTestBase {
    // ---------------------------------------------------------------- settleCalls
    function test_SettleCalls_Happy() public {
        _openDefault();
        vm.expectEmit(true, false, false, true, address(vault));
        emit RecoilVault.CallsSettled(SID, 7, 7 * PRICE, RCPT);
        _calls(SID, 7);

        assertEq(vault.getSession(SID).spent, 7 * PRICE);
        assertEq(vault.creatorBalances(creator), 7 * PRICE);
        assertEq(vault.getRemainingCap(SID), MAX_SPEND - 7 * PRICE);
    }

    function test_SettleCalls_ExactlyToCapSucceeds() public {
        _openDefault();
        _calls(SID, MAX_SPEND / PRICE);
        assertEq(vault.getSession(SID).spent, MAX_SPEND);
        assertEq(vault.getRemainingCap(SID), 0);
    }

    function test_SettleCalls_RevertsNonSettler() public {
        _openDefault();
        address[4] memory callers = [stranger, creator, buyer, owner];
        for (uint256 i; i < callers.length; i++) {
            vm.prank(callers[i]);
            vm.expectRevert(RecoilVault.UnauthorizedSettler.selector);
            vault.settleCalls(SID, 1, RCPT);
        }
    }

    function test_SettleCalls_RevertsOverspend() public {
        _openDefault();
        uint256 over = MAX_SPEND / PRICE + 1;
        vm.prank(settler);
        vm.expectRevert(abi.encodeWithSelector(RecoilVault.SpendCapExceeded.selector, SID, over * PRICE, MAX_SPEND));
        vault.settleCalls(SID, over, RCPT);
    }

    function test_SettleCalls_OverspendAccountsForPriorSpend() public {
        _openDefault();
        _calls(SID, 999);
        uint256 remaining = MAX_SPEND - 999 * PRICE; // 1000 -> exactly one more call
        vm.prank(settler);
        vm.expectRevert(abi.encodeWithSelector(RecoilVault.SpendCapExceeded.selector, SID, 2 * PRICE, remaining));
        vault.settleCalls(SID, 2, RCPT);
        _calls(SID, 1);
    }

    function test_SettleCalls_HugeCountSaturatesRequested() public {
        _openDefault();
        vm.prank(settler);
        vm.expectRevert(
            abi.encodeWithSelector(RecoilVault.SpendCapExceeded.selector, SID, type(uint256).max, MAX_SPEND)
        );
        vault.settleCalls(SID, type(uint256).max, RCPT);
    }

    function test_SettleCalls_RevertsZeroCount() public {
        _openDefault();
        vm.prank(settler);
        vm.expectRevert(RecoilVault.InvalidCallCount.selector);
        vault.settleCalls(SID, 0, RCPT);
    }

    function test_SettleCalls_RevertsUnknownSession() public {
        vm.prank(settler);
        vm.expectRevert(RecoilVault.SessionNotFound.selector);
        vault.settleCalls(SID, 1, RCPT);
    }

    function test_SettleCalls_RevertsClosedSession() public {
        _openDefault();
        vm.prank(buyer);
        vault.refundSession(SID);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.SessionClosed.selector);
        vault.settleCalls(SID, 1, RCPT);
    }

    function test_SettleCalls_RevertsAtAndAfterExpiry() public {
        _openDefault();
        uint64 exp = vault.getSession(SID).expiresAt;

        vm.warp(exp - 1);
        _calls(SID, 1); // still valid one second before expiry

        vm.warp(exp);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.SessionExpired.selector);
        vault.settleCalls(SID, 1, RCPT);

        vm.warp(exp + 100);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.SessionExpired.selector);
        vault.settleCalls(SID, 1, RCPT);
    }

    function test_SettleCalls_PriceSnapshotIgnoresLaterUpdate() public {
        _openDefault();
        vm.prank(creator);
        vault.updateEndpoint(EP, PRICE * 50, true);
        _calls(SID, 3);
        assertEq(vault.getSession(SID).spent, 3 * PRICE, "snapshot price used");
        assertEq(vault.sessionPrice(SID), PRICE);

        // new session picks up new price
        _open(keccak256("s2"), MAX_SPEND);
        assertEq(vault.sessionPrice(keccak256("s2")), PRICE * 50);
    }

    function test_SettleCalls_WorksOnInactiveEndpoint() public {
        _openDefault();
        vm.prank(creator);
        vault.updateEndpoint(EP, PRICE, false);
        _calls(SID, 2);
        assertEq(vault.creatorBalances(creator), 2 * PRICE);
    }

    // ---------------------------------------------------------------- settleWithVoucher
    function test_Voucher_HappyBySettler() public {
        _openDefault();
        bytes memory sig = _sign(buyerPk, SID, 400_000, 1);
        vm.expectEmit(true, false, false, true, address(vault));
        emit RecoilVault.VoucherSettled(SID, 400_000, 400_000, 1, RCPT);
        vm.prank(settler);
        vault.settleWithVoucher(SID, 400_000, 1, RCPT, sig);

        assertEq(vault.getSession(SID).spent, 400_000);
        assertEq(vault.sessionNonces(SID), 1);
        assertEq(vault.creatorBalances(creator), 400_000);
    }

    function test_Voucher_HappyByCreator() public {
        _openDefault();
        bytes memory sig = _sign(buyerPk, SID, 250_000, 1);
        vm.prank(creator);
        vault.settleWithVoucher(SID, 250_000, 1, RCPT, sig);
        assertEq(vault.creatorBalances(creator), 250_000);
    }

    function test_Voucher_SequentialCumulativeCreditsDeltas() public {
        _openDefault();
        _voucher(SID, 100_000, 1);
        bytes memory sig = _sign(buyerPk, SID, 350_000, 5); // nonce may skip, must increase
        vm.expectEmit(true, false, false, true, address(vault));
        emit RecoilVault.VoucherSettled(SID, 350_000, 250_000, 5, RCPT);
        vm.prank(settler);
        vault.settleWithVoucher(SID, 350_000, 5, RCPT, sig);
        assertEq(vault.creatorBalances(creator), 350_000);
        assertEq(vault.sessionNonces(SID), 5);
    }

    function test_Voucher_RevertsStrangerAndBuyerCaller() public {
        _openDefault();
        bytes memory sig = _sign(buyerPk, SID, 1_000, 1);
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(RecoilVault.UnauthorizedSettlementCaller.selector, stranger));
        vault.settleWithVoucher(SID, 1_000, 1, RCPT, sig);

        vm.prank(buyer);
        vm.expectRevert(abi.encodeWithSelector(RecoilVault.UnauthorizedSettlementCaller.selector, buyer));
        vault.settleWithVoucher(SID, 1_000, 1, RCPT, sig);
    }

    function test_Voucher_RevertsOverspend() public {
        _openDefault();
        uint256 cum = MAX_SPEND + 1;
        bytes memory sig = _sign(buyerPk, SID, cum, 1);
        vm.prank(settler);
        vm.expectRevert(abi.encodeWithSelector(RecoilVault.SpendCapExceeded.selector, SID, cum, MAX_SPEND));
        vault.settleWithVoucher(SID, cum, 1, RCPT, sig);
    }

    function test_Voucher_OverspendReportsDeltaAndRemaining() public {
        _openDefault();
        _calls(SID, 100); // spent 100_000
        uint256 cum = MAX_SPEND + 5;
        bytes memory sig = _sign(buyerPk, SID, cum, 1);
        vm.prank(settler);
        vm.expectRevert(
            abi.encodeWithSelector(RecoilVault.SpendCapExceeded.selector, SID, cum - 100_000, MAX_SPEND - 100_000)
        );
        vault.settleWithVoucher(SID, cum, 1, RCPT, sig);
    }

    function test_Voucher_RevertsZeroOrNonIncreasingCumulative() public {
        _openDefault();
        bytes memory sig0 = _sign(buyerPk, SID, 0, 1);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.InvalidCumulativeAmount.selector);
        vault.settleWithVoucher(SID, 0, 1, RCPT, sig0);

        _voucher(SID, 500, 1);
        bytes memory sigEq = _sign(buyerPk, SID, 500, 2);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.InvalidCumulativeAmount.selector);
        vault.settleWithVoucher(SID, 500, 2, RCPT, sigEq);

        bytes memory sigLow = _sign(buyerPk, SID, 400, 3);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.InvalidCumulativeAmount.selector);
        vault.settleWithVoucher(SID, 400, 3, RCPT, sigLow);
    }

    function test_Voucher_RevertsNonceZero() public {
        _openDefault();
        bytes memory sig = _sign(buyerPk, SID, 500, 0);
        vm.prank(settler);
        vm.expectRevert(abi.encodeWithSelector(RecoilVault.InvalidNonce.selector, SID, 0, 0));
        vault.settleWithVoucher(SID, 500, 0, RCPT, sig);
    }

    function test_Voucher_RevertsReplayAndNonIncreasingNonce() public {
        _openDefault();
        bytes memory sig = _sign(buyerPk, SID, 500, 3);
        vm.prank(settler);
        vault.settleWithVoucher(SID, 500, 3, RCPT, sig);

        // exact replay: cumulative no longer exceeds spent -> InvalidCumulativeAmount
        vm.prank(settler);
        vm.expectRevert(RecoilVault.InvalidCumulativeAmount.selector);
        vault.settleWithVoucher(SID, 500, 3, RCPT, sig);

        // higher cumulative, same nonce
        bytes memory sigSame = _sign(buyerPk, SID, 600, 3);
        vm.prank(settler);
        vm.expectRevert(abi.encodeWithSelector(RecoilVault.InvalidNonce.selector, SID, 3, 3));
        vault.settleWithVoucher(SID, 600, 3, RCPT, sigSame);

        // higher cumulative, lower nonce
        bytes memory sigLow = _sign(buyerPk, SID, 600, 2);
        vm.prank(settler);
        vm.expectRevert(abi.encodeWithSelector(RecoilVault.InvalidNonce.selector, SID, 2, 3));
        vault.settleWithVoucher(SID, 600, 2, RCPT, sigLow);
    }

    function test_Voucher_RevertsWrongSigner() public {
        _openDefault();
        (, uint256 otherPk) = makeAddrAndKey("attacker");
        bytes memory sig = _sign(otherPk, SID, 500, 1);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.InvalidSignature.selector);
        vault.settleWithVoucher(SID, 500, 1, RCPT, sig);
    }

    function test_Voucher_RevertsTamperedAmount() public {
        _openDefault();
        bytes memory sig = _sign(buyerPk, SID, 500, 1);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.InvalidSignature.selector);
        vault.settleWithVoucher(SID, 501, 1, RCPT, sig);
    }

    function test_Voucher_RevertsTamperedNonce() public {
        _openDefault();
        bytes memory sig = _sign(buyerPk, SID, 500, 1);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.InvalidSignature.selector);
        vault.settleWithVoucher(SID, 500, 2, RCPT, sig);
    }

    function test_Voucher_RevertsSignatureForOtherSession() public {
        _openDefault();
        bytes32 sid2 = keccak256("session-2");
        _open(sid2, MAX_SPEND);
        bytes memory sig = _sign(buyerPk, sid2, 500, 1);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.InvalidSignature.selector);
        vault.settleWithVoucher(SID, 500, 1, RCPT, sig);
    }

    function test_Voucher_RevertsMalformedOrEmptySignature() public {
        _openDefault();
        vm.prank(settler);
        vm.expectRevert(RecoilVault.InvalidSignature.selector);
        vault.settleWithVoucher(SID, 500, 1, RCPT, "");

        vm.prank(settler);
        vm.expectRevert(RecoilVault.InvalidSignature.selector);
        vault.settleWithVoucher(SID, 500, 1, RCPT, new bytes(65));
    }

    function test_Voucher_SignatureFromOtherChainDomainRejected() public {
        _openDefault();
        bytes memory sig = _sign(buyerPk, SID, 500, 1);
        vm.chainId(block.chainid + 1);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.InvalidSignature.selector);
        vault.settleWithVoucher(SID, 500, 1, RCPT, sig);
    }

    function test_Voucher_RevertsUnknownClosedExpired() public {
        bytes memory sigNone = _sign(buyerPk, SID, 500, 1);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.SessionNotFound.selector);
        vault.settleWithVoucher(SID, 500, 1, RCPT, sigNone);

        _openDefault();
        bytes memory sig = _sign(buyerPk, SID, 500, 1);
        uint64 exp = vault.getSession(SID).expiresAt;

        vm.warp(exp);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.SessionExpired.selector);
        vault.settleWithVoucher(SID, 500, 1, RCPT, sig);
        vm.warp(exp - 10);

        vm.prank(buyer);
        vault.refundSession(SID);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.SessionClosed.selector);
        vault.settleWithVoucher(SID, 500, 1, RCPT, sig);
    }

    function test_Voucher_IgnoresEndpointPriceAndActivity() public {
        _openDefault();
        vm.prank(creator);
        vault.updateEndpoint(EP, PRICE * 99, false);
        _voucher(SID, 123, 1);
        assertEq(vault.creatorBalances(creator), 123);
    }

    function test_Voucher_Erc1271WalletBuyer() public {
        Wallet1271 w = new Wallet1271();
        usdc.mint(address(w), MAX_SPEND);
        w.exec(address(usdc), abi.encodeWithSignature("approve(address,uint256)", address(vault), MAX_SPEND));
        w.exec(
            address(vault),
            abi.encodeWithSignature(
                "createSession(bytes32,bytes32,uint256,uint64)", SID, EP, MAX_SPEND, _expiry()
            )
        );
        w.approve(vault.hashVoucher(SID, 600, 1));
        vm.prank(settler);
        vault.settleWithVoucher(SID, 600, 1, RCPT, hex"1234");
        assertEq(vault.creatorBalances(creator), 600);

        // a different digest is rejected by the wallet
        vm.prank(settler);
        vm.expectRevert(RecoilVault.InvalidSignature.selector);
        vault.settleWithVoucher(SID, 700, 2, RCPT, hex"1234");
    }

    // ---------------------------------------------------------------- mixing
    function test_Mixing_VoucherCumulativeIncludesPriorCalls() public {
        _openDefault();
        _calls(SID, 100); // 100_000
        bytes memory sig = _sign(buyerPk, SID, 300_000, 1);
        vm.expectEmit(true, false, false, true, address(vault));
        emit RecoilVault.VoucherSettled(SID, 300_000, 200_000, 1, RCPT);
        vm.prank(settler);
        vault.settleWithVoucher(SID, 300_000, 1, RCPT, sig);

        assertEq(vault.getSession(SID).spent, 300_000);
        assertEq(vault.creatorBalances(creator), 300_000);
    }

    function test_Mixing_VoucherBelowPriorCallsReverts() public {
        _openDefault();
        _calls(SID, 100);
        bytes memory sig = _sign(buyerPk, SID, 100_000, 1);
        vm.prank(settler);
        vm.expectRevert(RecoilVault.InvalidCumulativeAmount.selector);
        vault.settleWithVoucher(SID, 100_000, 1, RCPT, sig);
    }

    function test_Mixing_CallsAfterVoucherStackOnSpent() public {
        _openDefault();
        _voucher(SID, 900_000, 1);
        _calls(SID, 100); // exactly to cap
        assertEq(vault.getSession(SID).spent, MAX_SPEND);
        vm.prank(settler);
        vm.expectRevert(abi.encodeWithSelector(RecoilVault.SpendCapExceeded.selector, SID, PRICE, 0));
        vault.settleCalls(SID, 1, RCPT);
        assertEq(vault.creatorBalances(creator), MAX_SPEND);
    }

    // ---------------------------------------------------------------- withdraw
    function _credit(uint256 amount) internal {
        bytes32 sid = keccak256(abi.encode("credit", amount));
        _open(sid, amount);
        _voucher(sid, amount, 1);
    }

    function test_Withdraw_SplitsNinetyFiveFive() public {
        _credit(1_000_000);
        uint256 vaultBefore = usdc.balanceOf(address(vault));
        vm.expectEmit(true, false, false, true, address(vault));
        emit RecoilVault.CreatorWithdrawn(creator, 950_000, 50_000);
        vm.prank(creator);
        vault.withdrawCreatorEarnings();

        assertEq(usdc.balanceOf(creator), 950_000);
        assertEq(usdc.balanceOf(treasury), 50_000);
        assertEq(usdc.balanceOf(address(vault)), vaultBefore - 1_000_000);
        assertEq(vault.creatorBalances(creator), 0);
    }

    function test_Withdraw_Below20UnitsPaysZeroFee() public {
        _credit(19);
        vm.expectEmit(true, false, false, true, address(vault));
        emit RecoilVault.CreatorWithdrawn(creator, 19, 0);
        vm.prank(creator);
        vault.withdrawCreatorEarnings();
        assertEq(usdc.balanceOf(creator), 19);
        assertEq(usdc.balanceOf(treasury), 0);
    }

    function test_Withdraw_At20UnitsPaysOneFee() public {
        _credit(20);
        vm.prank(creator);
        vault.withdrawCreatorEarnings();
        assertEq(usdc.balanceOf(creator), 19);
        assertEq(usdc.balanceOf(treasury), 1);
    }

    function test_Withdraw_RevertsNoEarningsAndDoubleWithdraw() public {
        vm.prank(stranger);
        vm.expectRevert(RecoilVault.NoEarnings.selector);
        vault.withdrawCreatorEarnings();

        _credit(1_000);
        vm.prank(creator);
        vault.withdrawCreatorEarnings();
        vm.prank(creator);
        vm.expectRevert(RecoilVault.NoEarnings.selector);
        vault.withdrawCreatorEarnings();
    }

    function test_Withdraw_UsesCurrentTreasuryAfterRotation() public {
        address t2 = makeAddr("t2");
        vm.prank(owner);
        vault.setTreasury(t2);
        _credit(1_000_000);
        vm.prank(creator);
        vault.withdrawCreatorEarnings();
        assertEq(usdc.balanceOf(t2), 50_000);
        assertEq(usdc.balanceOf(treasury), 0);
    }

    function test_Withdraw_IsPerCreator() public {
        vm.prank(creator2);
        vault.registerEndpoint(EP2, 10);
        _credit(1_000);
        vm.prank(creator2);
        vm.expectRevert(RecoilVault.NoEarnings.selector);
        vault.withdrawCreatorEarnings();
        assertEq(vault.creatorBalances(creator), 1_000);
    }
}
