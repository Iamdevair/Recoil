// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {RecoilVault} from "../RecoilVault.sol";
import {RecoilVaultTestBase} from "./RecoilVault.Base.t.sol";

/// Constructor, ownership, endpoints, sessions, refunds, views.
contract RecoilVaultTest is RecoilVaultTestBase {
    // ---------------------------------------------------------------- constructor
    function test_Constructor_SetsState() public view {
        assertEq(address(vault.usdc()), address(usdc));
        assertEq(vault.treasury(), treasury);
        assertEq(vault.settler(), settler);
        assertEq(vault.owner(), owner);
        assertEq(vault.PROTOCOL_FEE_BPS(), 500);
        assertEq(vault.BPS_DENOMINATOR(), 10_000);
        assertEq(
            vault.SPEND_VOUCHER_TYPEHASH(),
            keccak256("SpendVoucher(bytes32 sessionId,uint256 cumulativeAmount,uint256 nonce)")
        );
    }

    function test_Constructor_RevertsOnZeroUsdc() public {
        vm.expectRevert(RecoilVault.ZeroAddress.selector);
        new RecoilVault(address(0), treasury, settler);
    }

    function test_Constructor_RevertsOnZeroTreasury() public {
        vm.expectRevert(RecoilVault.ZeroAddress.selector);
        new RecoilVault(address(usdc), address(0), settler);
    }

    function test_Constructor_RevertsOnZeroSettler() public {
        vm.expectRevert(RecoilVault.ZeroAddress.selector);
        new RecoilVault(address(usdc), treasury, address(0));
    }

    function test_DomainSeparator_MatchesEip712() public view {
        bytes32 expected = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("RecoilVault"),
                keccak256("1"),
                block.chainid,
                address(vault)
            )
        );
        assertEq(vault.domainSeparator(), expected);
    }

    function test_HashVoucher_MatchesManualDigest() public view {
        bytes32 structHash = keccak256(abi.encode(vault.SPEND_VOUCHER_TYPEHASH(), SID, uint256(500), uint256(1)));
        bytes32 expected = keccak256(abi.encodePacked("\x19\x01", vault.domainSeparator(), structHash));
        assertEq(vault.hashVoucher(SID, 500, 1), expected);
    }

    // ---------------------------------------------------------------- ownership
    function test_Ownable2Step_TwoStepTransfer() public {
        address newOwner = makeAddr("newOwner");
        vm.prank(owner);
        vault.transferOwnership(newOwner);
        assertEq(vault.owner(), owner, "owner unchanged until accept");
        assertEq(vault.pendingOwner(), newOwner);

        vm.prank(newOwner);
        vault.acceptOwnership();
        assertEq(vault.owner(), newOwner);
        assertEq(vault.pendingOwner(), address(0));
    }

    function test_Ownable2Step_AcceptByNonPendingReverts() public {
        vm.prank(owner);
        vault.transferOwnership(makeAddr("newOwner"));
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, stranger));
        vault.acceptOwnership();
    }

    function test_Ownable2Step_TransferByNonOwnerReverts() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, stranger));
        vault.transferOwnership(stranger);
    }

    function test_RenounceOwnership_RevertsForOwner() public {
        vm.prank(owner);
        vm.expectRevert(RecoilVault.RenounceDisabled.selector);
        vault.renounceOwnership();
        assertEq(vault.owner(), owner);
    }

    function test_RenounceOwnership_NonOwnerRevertsUnauthorized() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, stranger));
        vault.renounceOwnership();
    }

    // ---------------------------------------------------------------- setters
    function test_SetTreasury_Happy() public {
        address t = makeAddr("t2");
        vm.expectEmit(true, true, false, false, address(vault));
        emit RecoilVault.TreasuryUpdated(treasury, t);
        vm.prank(owner);
        vault.setTreasury(t);
        assertEq(vault.treasury(), t);
    }

    function test_SetTreasury_RevertsZeroAndNonOwner() public {
        vm.prank(owner);
        vm.expectRevert(RecoilVault.ZeroAddress.selector);
        vault.setTreasury(address(0));

        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, stranger));
        vault.setTreasury(stranger);
    }

    function test_SetSettler_Happy() public {
        address s = makeAddr("s2");
        vm.expectEmit(true, true, false, false, address(vault));
        emit RecoilVault.SettlerUpdated(settler, s);
        vm.prank(owner);
        vault.setSettler(s);
        assertEq(vault.settler(), s);

        // old settler no longer authorized
        _openDefault();
        vm.prank(settler);
        vm.expectRevert(RecoilVault.UnauthorizedSettler.selector);
        vault.settleCalls(SID, 1, RCPT);
    }

    function test_SetSettler_RevertsZeroAndNonOwner() public {
        vm.prank(owner);
        vm.expectRevert(RecoilVault.ZeroAddress.selector);
        vault.setSettler(address(0));

        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, stranger));
        vault.setSettler(stranger);
    }

    // ---------------------------------------------------------------- endpoints
    function test_RegisterEndpoint_Happy() public {
        vm.expectEmit(true, true, false, true, address(vault));
        emit RecoilVault.EndpointRegistered(EP2, creator2, 77);
        vm.prank(creator2);
        vault.registerEndpoint(EP2, 77);

        RecoilVault.Endpoint memory e = vault.getEndpoint(EP2);
        assertEq(e.creator, creator2);
        assertEq(e.pricePerCall, 77);
        assertTrue(e.active);
    }

    function test_RegisterEndpoint_RevertsDuplicateAndZeroPrice() public {
        vm.prank(stranger);
        vm.expectRevert(RecoilVault.EndpointAlreadyRegistered.selector);
        vault.registerEndpoint(EP, 5);

        vm.prank(creator2);
        vm.expectRevert(RecoilVault.InvalidPrice.selector);
        vault.registerEndpoint(EP2, 0);
    }

    function test_UpdateEndpoint_Happy() public {
        vm.expectEmit(true, false, false, true, address(vault));
        emit RecoilVault.EndpointUpdated(EP, 2_000, false);
        vm.prank(creator);
        vault.updateEndpoint(EP, 2_000, false);

        RecoilVault.Endpoint memory e = vault.getEndpoint(EP);
        assertEq(e.pricePerCall, 2_000);
        assertFalse(e.active);
        assertEq(e.creator, creator);
    }

    function test_UpdateEndpoint_RevertsNonCreator() public {
        vm.prank(stranger);
        vm.expectRevert(RecoilVault.UnauthorizedCreator.selector);
        vault.updateEndpoint(EP, 5, true);
    }

    function test_UpdateEndpoint_RevertsUnregisteredAndZeroPrice() public {
        vm.prank(creator);
        vm.expectRevert(RecoilVault.EndpointNotRegistered.selector);
        vault.updateEndpoint(EP2, 5, true);

        vm.prank(creator);
        vm.expectRevert(RecoilVault.InvalidPrice.selector);
        vault.updateEndpoint(EP, 0, true);
    }

    function test_GetEndpoint_UnregisteredIsZero() public view {
        RecoilVault.Endpoint memory e = vault.getEndpoint(EP2);
        assertEq(e.creator, address(0));
        assertEq(e.pricePerCall, 0);
        assertFalse(e.active);
    }

    // ---------------------------------------------------------------- createSession
    function test_CreateSession_Happy() public {
        uint64 exp = _expiry();
        vm.expectEmit(true, true, true, true, address(vault));
        emit RecoilVault.SessionCreated(SID, buyer, EP, MAX_SPEND, exp);
        vm.prank(buyer);
        vault.createSession(SID, EP, MAX_SPEND, exp);

        RecoilVault.Session memory s = vault.getSession(SID);
        assertEq(s.buyer, buyer);
        assertEq(s.endpointId, EP);
        assertEq(s.maxSpend, MAX_SPEND);
        assertEq(s.spent, 0);
        assertEq(s.expiresAt, exp);
        assertFalse(s.closed);
        assertEq(vault.sessionPrice(SID), PRICE);
        assertEq(usdc.balanceOf(address(vault)), MAX_SPEND);
        assertEq(vault.getRemainingCap(SID), MAX_SPEND);
    }

    function test_CreateSession_RevertsDuplicateId() public {
        _openDefault();
        vm.prank(buyer);
        vm.expectRevert(RecoilVault.SessionAlreadyExists.selector);
        vault.createSession(SID, EP, MAX_SPEND, _expiry());
    }

    function test_CreateSession_RevertsUnregisteredEndpoint() public {
        uint64 exp = _expiry();
        vm.prank(buyer);
        vm.expectRevert(RecoilVault.EndpointNotRegistered.selector);
        vault.createSession(SID, EP2, MAX_SPEND, exp);
    }

    function test_CreateSession_RevertsInactiveEndpoint() public {
        vm.prank(creator);
        vault.updateEndpoint(EP, PRICE, false);
        uint64 exp = _expiry();
        vm.prank(buyer);
        vm.expectRevert(RecoilVault.EndpointInactive.selector);
        vault.createSession(SID, EP, MAX_SPEND, exp);
    }

    function test_CreateSession_RevertsZeroMaxSpend() public {
        uint64 exp = _expiry();
        vm.prank(buyer);
        vm.expectRevert(RecoilVault.InvalidMaxSpend.selector);
        vault.createSession(SID, EP, 0, exp);
    }

    function test_CreateSession_RevertsPastOrCurrentExpiry() public {
        uint64 nowTs = uint64(block.timestamp);
        vm.prank(buyer);
        vm.expectRevert(RecoilVault.InvalidExpiry.selector);
        vault.createSession(SID, EP, MAX_SPEND, nowTs);

        vm.prank(buyer);
        vm.expectRevert(RecoilVault.InvalidExpiry.selector);
        vault.createSession(SID, EP, MAX_SPEND, nowTs - 1);
    }

    function test_CreateSession_RevertsWithoutAllowanceOrBalance() public {
        uint64 exp = _expiry();
        vm.prank(stranger); // no funds / approval
        vm.expectRevert();
        vault.createSession(SID, EP, MAX_SPEND, exp);
    }

    function test_CreateSession_IdCannotBeReusedAfterRefund() public {
        _openDefault();
        vm.prank(buyer);
        vault.refundSession(SID);
        vm.prank(buyer);
        vm.expectRevert(RecoilVault.SessionAlreadyExists.selector);
        vault.createSession(SID, EP, MAX_SPEND, _expiry());
    }

    function test_CreateSession5_Happy() public {
        uint64 exp = _expiry();
        vm.expectEmit(true, true, true, true, address(vault));
        emit RecoilVault.SessionCreated(SID, buyer, EP, MAX_SPEND, exp);
        vm.prank(buyer);
        vault.createSession(SID, EP, MAX_SPEND, exp, PRICE); // exactly at cap
        assertEq(vault.getSession(SID).buyer, buyer);
        assertEq(vault.sessionPrice(SID), PRICE);
        assertEq(usdc.balanceOf(address(vault)), MAX_SPEND);
    }

    function test_CreateSession5_RevertsPriceAboveMax() public {
        uint64 exp = _expiry();
        vm.prank(buyer);
        vm.expectRevert(abi.encodeWithSelector(RecoilVault.PriceAboveMax.selector, PRICE, PRICE - 1));
        vault.createSession(SID, EP, MAX_SPEND, exp, PRICE - 1);
    }

    function test_CreateSession5_PriceRaisedBeforeCreationIsBlocked() public {
        vm.prank(creator);
        vault.updateEndpoint(EP, PRICE * 10, true);
        uint64 exp = _expiry();
        vm.prank(buyer);
        vm.expectRevert(abi.encodeWithSelector(RecoilVault.PriceAboveMax.selector, PRICE * 10, PRICE));
        vault.createSession(SID, EP, MAX_SPEND, exp, PRICE);
    }

    function test_CreateSession5_InheritsBaseValidations() public {
        uint64 exp = _expiry();
        vm.prank(buyer);
        vm.expectRevert(RecoilVault.EndpointNotRegistered.selector);
        vault.createSession(SID, EP2, MAX_SPEND, exp, 1);

        vm.prank(buyer);
        vm.expectRevert(RecoilVault.InvalidMaxSpend.selector);
        vault.createSession(SID, EP, 0, exp, PRICE);
    }

    // ---------------------------------------------------------------- refundSession
    function test_Refund_FullBeforeAnySpendAndBeforeExpiry() public {
        _openDefault();
        uint256 before = usdc.balanceOf(buyer);
        vm.expectEmit(true, true, false, true, address(vault));
        emit RecoilVault.SessionRefunded(SID, buyer, MAX_SPEND);
        vm.prank(buyer);
        vault.refundSession(SID);

        assertEq(usdc.balanceOf(buyer), before + MAX_SPEND);
        assertEq(usdc.balanceOf(address(vault)), 0);
        assertTrue(vault.getSession(SID).closed);
        assertEq(vault.getRemainingCap(SID), 0);
    }

    function test_Refund_PartialAfterSpend() public {
        _openDefault();
        _calls(SID, 100); // 100_000 spent
        uint256 before = usdc.balanceOf(buyer);
        vm.expectEmit(true, true, false, true, address(vault));
        emit RecoilVault.SessionRefunded(SID, buyer, MAX_SPEND - 100_000);
        vm.prank(buyer);
        vault.refundSession(SID);

        assertEq(usdc.balanceOf(buyer), before + MAX_SPEND - 100_000);
        // spent funds stay in the vault, owed to the creator
        assertEq(usdc.balanceOf(address(vault)), 100_000);
        assertEq(vault.creatorBalances(creator), 100_000);
    }

    function test_Refund_AfterExpiryStillWorks() public {
        _openDefault();
        skip(TTL + 1);
        uint256 before = usdc.balanceOf(buyer);
        vm.prank(buyer);
        vault.refundSession(SID);
        assertEq(usdc.balanceOf(buyer), before + MAX_SPEND);
    }

    function test_Refund_FullySpentRefundsZero() public {
        _openDefault();
        _voucher(SID, MAX_SPEND, 1);
        uint256 before = usdc.balanceOf(buyer);
        vm.expectEmit(true, true, false, true, address(vault));
        emit RecoilVault.SessionRefunded(SID, buyer, 0);
        vm.prank(buyer);
        vault.refundSession(SID);
        assertEq(usdc.balanceOf(buyer), before);
        assertTrue(vault.getSession(SID).closed);
    }

    function test_Refund_RevertsNonBuyer() public {
        _openDefault();
        vm.prank(stranger);
        vm.expectRevert(RecoilVault.UnauthorizedBuyer.selector);
        vault.refundSession(SID);

        vm.prank(creator);
        vm.expectRevert(RecoilVault.UnauthorizedBuyer.selector);
        vault.refundSession(SID);
    }

    function test_Refund_RevertsUnknownSession() public {
        vm.prank(buyer);
        vm.expectRevert(RecoilVault.SessionNotFound.selector);
        vault.refundSession(SID);
    }

    function test_Refund_RevertsWhenAlreadyClosed() public {
        _openDefault();
        vm.prank(buyer);
        vault.refundSession(SID);
        vm.prank(buyer);
        vm.expectRevert(RecoilVault.SessionClosed.selector);
        vault.refundSession(SID);
    }

    // ---------------------------------------------------------------- views
    function test_GetRemainingCap_TracksSpendAndUnknown() public {
        assertEq(vault.getRemainingCap(SID), 0);
        _openDefault();
        _calls(SID, 10);
        assertEq(vault.getRemainingCap(SID), MAX_SPEND - 10 * PRICE);
    }

    function test_GetSession_UnknownIsZero() public view {
        RecoilVault.Session memory s = vault.getSession(SID);
        assertEq(s.buyer, address(0));
        assertEq(s.maxSpend, 0);
    }
}
