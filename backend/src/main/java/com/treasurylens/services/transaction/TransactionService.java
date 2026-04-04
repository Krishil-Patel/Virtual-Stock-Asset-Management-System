package com.treasurylens.services.transaction;

import com.treasurylens.services.alert.AlertEvaluationService;
import com.treasurylens.services.audit.AuditService;
import com.treasurylens.services.auth.AuthService;
import com.treasurylens.services.league.LeagueActivityService;
import com.treasurylens.services.league.LeagueService;
import com.treasurylens.services.league.LeagueTransactionSyncService;
import com.treasurylens.services.marketdata.MarketQuoteService;
import com.treasurylens.services.portfolio.PortfolioService;

import com.treasurylens.dtos.transaction.CreateTransactionRequest;
import com.treasurylens.dtos.transaction.TransactionResponse;
import com.treasurylens.dtos.transaction.TransactionSummaryResponse;
import com.treasurylens.dtos.transaction.UpdateTransactionRequest;
import com.treasurylens.entities.asset.Asset;
import com.treasurylens.entities.ledger.LedgerTransaction;
import com.treasurylens.entities.portfolio.Portfolio;
import com.treasurylens.entities.user.User;
import com.treasurylens.enums.asset.AssetType;
import com.treasurylens.enums.transaction.TransactionType;
import com.treasurylens.repositories.asset.AssetRepository;
import com.treasurylens.repositories.ledger.LedgerTransactionRepository;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class TransactionService {

    private static final BigDecimal LARGE_NOTIONAL_ABS = new BigDecimal("50000");

    private final AuthService authService;
    private final PortfolioService portfolioService;
    private final LedgerTransactionRepository transactionRepository;
    private final AssetRepository assetRepository;
    private final AlertEvaluationService alertEvaluationService;
    private final AuditService auditService;
    private final LeagueService leagueService;
    private final LeagueTransactionSyncService leagueTransactionSyncService;
    private final LeagueActivityService leagueActivityService;
    private final MarketQuoteService marketQuoteService;

    public TransactionService(
            AuthService authService,
            PortfolioService portfolioService,
            LedgerTransactionRepository transactionRepository,
            AssetRepository assetRepository,
            AlertEvaluationService alertEvaluationService,
            AuditService auditService,
            LeagueService leagueService,
            LeagueTransactionSyncService leagueTransactionSyncService,
            LeagueActivityService leagueActivityService,
            MarketQuoteService marketQuoteService) {
        this.authService = authService;
        this.portfolioService = portfolioService;
        this.transactionRepository = transactionRepository;
        this.assetRepository = assetRepository;
        this.alertEvaluationService = alertEvaluationService;
        this.auditService = auditService;
        this.leagueService = leagueService;
        this.leagueTransactionSyncService = leagueTransactionSyncService;
        this.leagueActivityService = leagueActivityService;
        this.marketQuoteService = marketQuoteService;
    }

    @Transactional(readOnly = true)
    public Page<TransactionResponse> listTransactions(
            Long portfolioId,
            Long assetId,
            TransactionType type,
            Instant from,
            Instant to,
            Pageable pageable) {
        User user = authService.requireCurrentUser();
        Specification<LedgerTransaction> spec = filterOwned(user.getId(), portfolioId, assetId, type, from, to);
        return transactionRepository.findAll(spec, pageable).map(this::toResponse);
    }

    @Transactional(readOnly = true)
    public TransactionSummaryResponse summarizeTransactions(
            Long portfolioId, Long assetId, TransactionType type, Instant from, Instant to) {
        User user = authService.requireCurrentUser();
        Specification<LedgerTransaction> spec = filterOwned(user.getId(), portfolioId, assetId, type, from, to);
        List<LedgerTransaction> rows = transactionRepository.findAll(spec, Sort.by(Sort.Direction.DESC, "transactionDate"));
        BigDecimal inflows = BigDecimal.ZERO;
        BigDecimal outflows = BigDecimal.ZERO;
        BigDecimal fees = BigDecimal.ZERO;
        int feeRows = 0;
        int large = 0;
        for (LedgerTransaction tx : rows) {
            BigDecimal amt = tx.getTotalAmount();
            if (amt != null) {
                if (amt.compareTo(BigDecimal.ZERO) > 0) {
                    inflows = inflows.add(amt);
                } else if (amt.compareTo(BigDecimal.ZERO) < 0) {
                    outflows = outflows.add(amt.abs());
                }
                if (amt.abs().compareTo(LARGE_NOTIONAL_ABS) >= 0) {
                    large++;
                }
            }
            BigDecimal fee = tx.getFee();
            if (fee != null && fee.compareTo(BigDecimal.ZERO) != 0) {
                fees = fees.add(fee.abs());
                feeRows++;
            }
        }
        return new TransactionSummaryResponse(
                rows.size(),
                inflows.setScale(8, RoundingMode.HALF_UP),
                outflows.setScale(8, RoundingMode.HALF_UP),
                fees.setScale(8, RoundingMode.HALF_UP),
                feeRows,
                large);
    }

    @Transactional(readOnly = true)
    public TransactionResponse getTransaction(Long transactionId) {
        User user = authService.requireCurrentUser();
        LedgerTransaction tx =
                transactionRepository
                        .findByIdAndPortfolio_User_Id(transactionId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));
        return toResponse(tx);
    }

    @Transactional
    public TransactionResponse createTransaction(CreateTransactionRequest request) {
        User user = authService.requireCurrentUser();
        Portfolio portfolio = portfolioService.requireOwnedPortfolio(user.getId(), request.portfolioId());
        Asset asset = resolveAsset(request.assetId(), request.symbol(), request.assetName(), request.assetType());
        BigDecimal unitPrice = request.unitPrice();
        BigDecimal totalAmount = request.totalAmount();
        if (isMarketPricedTrade(request.type(), asset.getType())) {
            unitPrice = marketQuoteService.requireUsdPrice(asset);
            totalAmount = null;
        }
        LedgerTransaction tx = new LedgerTransaction();
        tx.setPortfolio(portfolio);
        tx.setAsset(asset);
        applyCommonFields(tx, request.type(), request.quantity(), unitPrice, request.fee(), totalAmount);
        tx.setTransactionDate(request.transactionDate());
        tx.setNotes(trimToNull(request.notes()));
        tx.setSource(trimToNull(request.source()));
        leagueService.assertLeagueTradeAllowed(portfolio, request.type());
        LedgerTransaction saved = transactionRepository.save(tx);
        leagueTransactionSyncService.syncAfterCreate(saved);
        if (portfolio.getLeague() != null
                && (saved.getType() == TransactionType.BUY || saved.getType() == TransactionType.SELL)) {
            leagueActivityService.recordTrade(portfolio.getLeague(), user, saved);
        }
        alertEvaluationService.evaluateUnusualTransaction(user.getId(), saved);
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("portfolioId", saved.getPortfolio().getId());
        meta.put("type", saved.getType().name());
        meta.put("symbol", saved.getAsset().getSymbol());
        auditService.record(
                user, AuditService.ACTION_TRANSACTION_CREATED, "LedgerTransaction", String.valueOf(saved.getId()), meta);
        return toResponse(saved);
    }

    @Transactional
    public TransactionResponse updateTransaction(Long transactionId, UpdateTransactionRequest request) {
        User user = authService.requireCurrentUser();
        LedgerTransaction tx =
                transactionRepository
                        .findByIdAndPortfolio_User_Id(transactionId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));
        if (tx.getPortfolio().getLeague() != null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Cannot edit transactions in a fantasy league portfolio");
        }
        Portfolio portfolio = portfolioService.requireOwnedPortfolio(user.getId(), request.portfolioId());
        Asset asset = resolveAsset(request.assetId(), request.symbol(), request.assetName(), request.assetType());
        tx.setPortfolio(portfolio);
        tx.setAsset(asset);
        applyCommonFields(
                tx,
                request.type(),
                request.quantity(),
                request.unitPrice(),
                request.fee(),
                request.totalAmount());
        tx.setTransactionDate(request.transactionDate());
        tx.setNotes(trimToNull(request.notes()));
        tx.setSource(trimToNull(request.source()));
        LedgerTransaction saved = transactionRepository.save(tx);
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("portfolioId", saved.getPortfolio().getId());
        meta.put("type", saved.getType().name());
        meta.put("symbol", saved.getAsset().getSymbol());
        auditService.record(
                user,
                AuditService.ACTION_TRANSACTION_UPDATED,
                "LedgerTransaction",
                String.valueOf(saved.getId()),
                meta);
        return toResponse(saved);
    }

    @Transactional
    public void deleteTransaction(Long transactionId) {
        User user = authService.requireCurrentUser();
        LedgerTransaction tx =
                transactionRepository
                        .findByIdAndPortfolio_User_Id(transactionId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));
        if (tx.getPortfolio().getLeague() != null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Cannot delete transactions in a fantasy league portfolio");
        }
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("portfolioId", tx.getPortfolio().getId());
        meta.put("type", tx.getType().name());
        meta.put("symbol", tx.getAsset().getSymbol());
        auditService.record(
                user, AuditService.ACTION_TRANSACTION_DELETED, "LedgerTransaction", String.valueOf(tx.getId()), meta);
        transactionRepository.delete(tx);
    }

    private void applyCommonFields(
            LedgerTransaction tx,
            TransactionType type,
            BigDecimal quantity,
            BigDecimal unitPrice,
            BigDecimal fee,
            BigDecimal totalAmount) {
        tx.setType(type);
        tx.setQuantity(quantity.stripTrailingZeros());
        tx.setUnitPrice(unitPrice != null ? unitPrice.stripTrailingZeros() : null);
        tx.setFee(fee != null ? fee.stripTrailingZeros() : null);
        tx.setTotalAmount(computeTotalAmount(quantity, unitPrice, fee, totalAmount).setScale(8, RoundingMode.HALF_UP));
    }

    private BigDecimal computeTotalAmount(
            BigDecimal quantity, BigDecimal unitPrice, BigDecimal fee, BigDecimal totalAmount) {
        if (totalAmount != null) {
            return totalAmount.stripTrailingZeros();
        }
        BigDecimal feePart = fee != null ? fee : BigDecimal.ZERO;
        if (unitPrice != null) {
            return quantity.multiply(unitPrice).add(feePart);
        }
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Provide totalAmount or unitPrice (with quantity) to derive amount");
    }

    private Asset resolveAsset(Long assetId, String symbol, String assetName, AssetType assetType) {
        if (assetId != null) {
            return assetRepository
                    .findById(assetId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown asset id"));
        }
        if (symbol == null || symbol.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Provide assetId or symbol");
        }
        String sym = symbol.trim().toUpperCase();
        return assetRepository
                .findBySymbolIgnoreCase(sym)
                .orElseGet(() -> createAsset(sym, assetName, assetType));
    }

    private static boolean isMarketPricedTrade(TransactionType type, AssetType assetType) {
        return (type == TransactionType.BUY || type == TransactionType.SELL)
                && (assetType == AssetType.STOCK || assetType == AssetType.CRYPTO);
    }

    private Asset createAsset(String symbol, String assetName, AssetType assetType) {
        AssetType type = assetType != null ? assetType : AssetType.STOCK;
        String name =
                assetName != null && !assetName.isBlank() ? assetName.trim() : symbol;
        Asset a = new Asset();
        a.setSymbol(symbol);
        a.setName(name);
        a.setType(type);
        a.setActive(true);
        return assetRepository.save(a);
    }

    private static String trimToNull(String s) {
        if (s == null) {
            return null;
        }
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    private TransactionResponse toResponse(LedgerTransaction tx) {
        Asset a = tx.getAsset();
        return new TransactionResponse(
                tx.getId(),
                tx.getPortfolio().getId(),
                a.getId(),
                a.getSymbol(),
                a.getName(),
                a.getType(),
                tx.getType(),
                tx.getQuantity(),
                tx.getUnitPrice(),
                tx.getFee(),
                tx.getTotalAmount(),
                tx.getTransactionDate(),
                tx.getNotes(),
                tx.getSource(),
                tx.getCreatedAt(),
                tx.getUpdatedAt());
    }

    private static Specification<LedgerTransaction> filterOwned(
            Long userId,
            Long portfolioId,
            Long assetId,
            TransactionType type,
            Instant from,
            Instant to) {
        return (root, query, cb) -> {
            Join<LedgerTransaction, Portfolio> portfolio = root.join("portfolio");
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(portfolio.get("user").get("id"), userId));
            if (portfolioId != null) {
                predicates.add(cb.equal(portfolio.get("id"), portfolioId));
            }
            if (assetId != null) {
                predicates.add(cb.equal(root.get("asset").get("id"), assetId));
            }
            if (type != null) {
                predicates.add(cb.equal(root.get("type"), type));
            }
            if (from != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("transactionDate"), from));
            }
            if (to != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("transactionDate"), to));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }
}
