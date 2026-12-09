// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {SignatureChecker} from "@openzeppelin/contracts/utils/cryptography/SignatureChecker.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

/// @title RecoilVault
/// @notice USDC escrow for endpoint calls and buyer-authorized cumulative vouchers.
/// @dev Intended for Arc Testnet USDC at 0x3600000000000000000000000000000000000000.
/// All prices, caps, voucher amounts and balances are raw USDC units (6 decimals).
/// Settlement is forbidden at or after expiresAt; buyers may refund at any time.
/// Endpoint deactivation prevents new sessions, not settlement of existing sessions.
/// Count-based settlement uses the price snapshotted at session creation; price updates only affect new sessions.
/// The configured settler is trusted to attest calls without a buyer signature.
/// Receipts are opaque event metadata, not on-chain proofs or deduplication keys.
/// refundSession is intentionally instant: buyers can refund before outstanding vouchers or settlements are submitted.
/// The off-chain settler is expected to settle each call batch promptly.
/// Fees are floored per withdrawal; withdrawals below 20 raw USDC units pay zero fee.
/// All funds are held in issuer USDC; an issuer blocklist of this vault would freeze refunds and withdrawals.
contract RecoilVault is Ownable2Step, ReentrancyGuard, EIP712 {
    using SafeERC20 for IERC20;

    uint256 public constant PROTOCOL_FEE_BPS = 500;
    uint256 public constant BPS_DENOMINATOR = 10_000;
    bytes32 public constant SPEND_VOUCHER_TYPEHASH =
        keccak256("SpendVoucher(bytes32 sessionId,uint256 cumulativeAmount,uint256 nonce)");

    struct Endpoint {
        address creator;
        uint256 pricePerCall;
        bool active;
    }

    struct Session {
        address buyer;
        bytes32 endpointId;
        uint256 maxSpend;
        uint256 spent;
        uint64 expiresAt;
        bool closed;
    }

    IERC20 public immutable usdc;
    address public treasury;
    address public settler;

    mapping(bytes32 endpointId => Endpoint) public endpoints;
    mapping(bytes32 sessionId => Session) public sessions;
    mapping(address creator => uint256 balance) public creatorBalances;
    mapping(bytes32 sessionId => uint256 nonce) public sessionNonces;
    mapping(bytes32 sessionId => uint256) public sessionPrice;

    error ZeroAddress();
    error EndpointAlreadyRegistered();
    error EndpointNotRegistered();
    error EndpointInactive();
    error InvalidPrice();
    error PriceAboveMax(uint256 price, uint256 maxPricePerCall);
    error UnauthorizedCreator();
    error UnauthorizedBuyer();
    error UnauthorizedSettler();
    error UnauthorizedSettlementCaller(address caller);
    error SessionAlreadyExists();
    error SessionNotFound();
    error SessionClosed();
    error SessionExpired();
    error InvalidMaxSpend();
    error InvalidExpiry();
    error InvalidCallCount();
    error SpendCapExceeded(bytes32 sessionId, uint256 requested, uint256 remaining);
    error InvalidCumulativeAmount();
    error InvalidNonce(bytes32 sessionId, uint256 supplied, uint256 lastAccepted);
    error InvalidSignature();
    error NoEarnings();
    error RenounceDisabled();

    event EndpointRegistered(bytes32 indexed endpointId, address indexed creator, uint256 pricePerCall);
    event EndpointUpdated(bytes32 indexed endpointId, uint256 pricePerCall, bool active);
    event SessionCreated(
        bytes32 indexed sessionId,
        address indexed buyer,
        bytes32 indexed endpointId,
        uint256 maxSpend,
        uint64 expiresAt
    );
    event SessionRefunded(bytes32 indexed sessionId, address indexed buyer, uint256 amount);
    event CallsSettled(
        bytes32 indexed sessionId,
        uint256 callCount,
        uint256 amount,
        bytes32 receiptHash
    );
    event VoucherSettled(
        bytes32 indexed sessionId,
        uint256 cumulativeAmount,
        uint256 delta,
        uint256 nonce,
        bytes32 receiptHash
    );
    event CreatorWithdrawn(address indexed creator, uint256 payout, uint256 fee);
    event TreasuryUpdated(address indexed previousTreasury, address indexed newTreasury);
    event SettlerUpdated(address indexed previousSettler, address indexed newSettler);

    constructor(address _usdc, address _treasury, address _settler)
        Ownable(msg.sender)
        EIP712("RecoilVault", "1")
    {
        if (_usdc == address(0) || _treasury == address(0) || _settler == address(0)) {
            revert ZeroAddress();
        }
        usdc = IERC20(_usdc);
        treasury = _treasury;
        settler = _settler;
    }

    modifier onlySettler() {
        if (msg.sender != settler) revert UnauthorizedSettler();
        _;
    }

    function renounceOwnership() public override onlyOwner {
        revert RenounceDisabled();
    }

    function registerEndpoint(bytes32 endpointId, uint256 pricePerCall) external {
        if (endpoints[endpointId].creator != address(0)) revert EndpointAlreadyRegistered();
        if (pricePerCall == 0) revert InvalidPrice();
        endpoints[endpointId] = Endpoint(msg.sender, pricePerCall, true);
        emit EndpointRegistered(endpointId, msg.sender, pricePerCall);
    }

    function updateEndpoint(bytes32 endpointId, uint256 newPrice, bool active) external {
        Endpoint storage endpoint = endpoints[endpointId];
        if (endpoint.creator == address(0)) revert EndpointNotRegistered();
        if (endpoint.creator != msg.sender) revert UnauthorizedCreator();
        if (newPrice == 0) revert InvalidPrice();
        endpoint.pricePerCall = newPrice;
        endpoint.active = active;
        emit EndpointUpdated(endpointId, newPrice, active);
    }

    /// @notice Deposit USDC to fund a session locked to a single endpoint.
    /// @dev Session IDs cannot be reused, including after refund or expiry. Snapshots the endpoint price for this session.
    /// Session IDs are caller-chosen and global, so a front-runner can squat a pending ID.
    /// Buyers should use random IDs and retry with a fresh one on revert.
    /// Buyers should use the overload with maxPricePerCall to bound the price they accept.
    function createSession(bytes32 sessionId, bytes32 endpointId, uint256 maxSpend, uint64 expiresAt)
        external
        nonReentrant
    {
        _createSession(sessionId, endpointId, maxSpend, expiresAt);
    }

    /// @notice Deposit USDC to fund a session with a maximum accepted price per call.
    /// @dev Buyers should use this overload to bound the price they accept. Snapshots the endpoint price for this session.
    /// Session IDs are caller-chosen and global, so a front-runner can squat a pending ID.
    /// Buyers should use random IDs and retry with a fresh one on revert.
    /// Session IDs cannot be reused, including after refund or expiry.
    /// @param maxPricePerCall Maximum endpoint price per call the buyer accepts, in raw USDC units.
    function createSession(
        bytes32 sessionId,
        bytes32 endpointId,
        uint256 maxSpend,
        uint64 expiresAt,
        uint256 maxPricePerCall
    ) external nonReentrant {
        uint256 price = endpoints[endpointId].pricePerCall;
        if (price > maxPricePerCall) revert PriceAboveMax(price, maxPricePerCall);
        _createSession(sessionId, endpointId, maxSpend, expiresAt);
    }

    function _createSession(bytes32 sessionId, bytes32 endpointId, uint256 maxSpend, uint64 expiresAt)
        private
    {
        if (sessions[sessionId].buyer != address(0)) revert SessionAlreadyExists();
        Endpoint storage endpoint = endpoints[endpointId];
        if (endpoint.creator == address(0)) revert EndpointNotRegistered();
        if (!endpoint.active) revert EndpointInactive();
        if (maxSpend == 0) revert InvalidMaxSpend();
        if (expiresAt <= block.timestamp) revert InvalidExpiry();

        sessions[sessionId] = Session({
            buyer: msg.sender,
            endpointId: endpointId,
            maxSpend: maxSpend,
            spent: 0,
            expiresAt: expiresAt,
            closed: false
        });
        sessionPrice[sessionId] = endpoint.pricePerCall;
        usdc.safeTransferFrom(msg.sender, address(this), maxSpend);
        emit SessionCreated(sessionId, msg.sender, endpointId, maxSpend, expiresAt);
    }

    /// @notice Close a session immediately and recover its unspent deposit.
    /// @dev No expiry restriction. Closing also invalidates all unsubmitted vouchers.
    function refundSession(bytes32 sessionId) external nonReentrant {
        Session storage session = sessions[sessionId];
        if (session.buyer == address(0)) revert SessionNotFound();
        if (session.buyer != msg.sender) revert UnauthorizedBuyer();
        if (session.closed) revert SessionClosed();

        session.closed = true;
        uint256 unspent = session.maxSpend - session.spent;
        if (unspent != 0) usdc.safeTransfer(session.buyer, unspent);
        emit SessionRefunded(sessionId, session.buyer, unspent);
    }

    /// @notice Credit the endpoint creator for calls attested by the trusted settler.
    /// @dev Reverts at or after expiry. Uses the session's snapshotted price even if the endpoint is inactive.
    function settleCalls(bytes32 sessionId, uint256 callCount, bytes32 receiptHash)
        external
        onlySettler
        nonReentrant
    {
        Session storage session = sessions[sessionId];
        _requireSettleable(session);
        if (callCount == 0) revert InvalidCallCount();
        Endpoint storage endpoint = endpoints[session.endpointId];
        uint256 price = sessionPrice[sessionId];
        uint256 remaining = session.maxSpend - session.spent;
        // Check before multiplication to return a custom error even for huge counts.
        if (callCount > remaining / price) {
            // Saturate the requested amount when its exact value would overflow.
            uint256 requested = callCount > type(uint256).max / price
                ? type(uint256).max
                : callCount * price;
            revert SpendCapExceeded(sessionId, requested, remaining);
        }
        uint256 amount = callCount * price;
        session.spent += amount;
        creatorBalances[endpoint.creator] += amount;
        emit CallsSettled(sessionId, callCount, amount, receiptHash);
    }

    /// @notice Settle a buyer-signed cumulative total, supporting EOAs and ERC-1271 wallets.
    /// @dev Reverts at or after expiry. The signed total includes all previous settlement,
    /// including settleCalls; only the delta above spent is credited. Nonces start at 1
    /// and must strictly increase. Endpoint price and activity do not affect vouchers.
    function settleWithVoucher(
        bytes32 sessionId,
        uint256 cumulativeAmount,
        uint256 nonce,
        bytes32 receiptHash,
        bytes calldata buyerSignature
    ) external nonReentrant {
        Session storage session = sessions[sessionId];
        _requireSettleable(session);
        address creator = endpoints[session.endpointId].creator;
        if (msg.sender != creator && msg.sender != settler) revert UnauthorizedSettlementCaller(msg.sender);
        if (cumulativeAmount <= session.spent) revert InvalidCumulativeAmount();
        if (cumulativeAmount > session.maxSpend) {
            revert SpendCapExceeded(sessionId, cumulativeAmount - session.spent, session.maxSpend - session.spent);
        }
        if (nonce <= sessionNonces[sessionId]) revert InvalidNonce(sessionId, nonce, sessionNonces[sessionId]);
        if (!SignatureChecker.isValidSignatureNow(
            session.buyer, hashVoucher(sessionId, cumulativeAmount, nonce), buyerSignature
        )) revert InvalidSignature();

        uint256 delta = cumulativeAmount - session.spent;
        session.spent = cumulativeAmount;
        sessionNonces[sessionId] = nonce;
        creatorBalances[creator] += delta;
        emit VoucherSettled(sessionId, cumulativeAmount, delta, nonce, receiptHash);
    }

    /// @notice Withdraw creator earnings, paying the protocol fee to the treasury atomically.
    /// @dev If a nonzero fee is due and the treasury cannot receive USDC, withdrawals revert
    /// until the owner rotates the treasury via setTreasury. The creator payout also reverts.
    function withdrawCreatorEarnings() external nonReentrant {
        uint256 balance = creatorBalances[msg.sender];
        if (balance == 0) revert NoEarnings();
        creatorBalances[msg.sender] = 0;
        uint256 fee = Math.mulDiv(balance, PROTOCOL_FEE_BPS, BPS_DENOMINATOR);
        uint256 payout = balance - fee;
        address feeRecipient = treasury;
        usdc.safeTransfer(msg.sender, payout);
        if (fee != 0) usdc.safeTransfer(feeRecipient, fee);
        emit CreatorWithdrawn(msg.sender, payout, fee);
    }

    function setTreasury(address newTreasury) external onlyOwner {
        if (newTreasury == address(0)) revert ZeroAddress();
        address previousTreasury = treasury;
        treasury = newTreasury;
        emit TreasuryUpdated(previousTreasury, newTreasury);
    }

    function setSettler(address newSettler) external onlyOwner {
        if (newSettler == address(0)) revert ZeroAddress();
        address previousSettler = settler;
        settler = newSettler;
        emit SettlerUpdated(previousSettler, newSettler);
    }

    /// @notice Returns a zero-valued struct for an unregistered endpoint.
    function getEndpoint(bytes32 endpointId) external view returns (Endpoint memory) {
        return endpoints[endpointId];
    }

    /// @notice Returns a zero-valued struct for an unknown session.
    function getSession(bytes32 sessionId) external view returns (Session memory) {
        return sessions[sessionId];
    }

    /// @notice Remaining deposit; zero for closed or unknown sessions.
    /// @dev Expired, unclosed sessions retain a refundable remaining cap.
    function getRemainingCap(bytes32 sessionId) external view returns (uint256) {
        Session storage session = sessions[sessionId];
        return session.closed ? 0 : session.maxSpend - session.spent;
    }

    /// @notice Full EIP-712 digest to sign, bound to this contract and chain ID.
    function hashVoucher(bytes32 sessionId, uint256 cumulativeAmount, uint256 nonce)
        public
        view
        returns (bytes32)
    {
        return _hashTypedDataV4(
            keccak256(abi.encode(SPEND_VOUCHER_TYPEHASH, sessionId, cumulativeAmount, nonce))
        );
    }

    function domainSeparator() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    function _requireSettleable(Session storage session) private view {
        if (session.buyer == address(0)) revert SessionNotFound();
        if (session.closed) revert SessionClosed();
        if (block.timestamp >= session.expiresAt) revert SessionExpired();
    }
}
