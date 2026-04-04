package com.treasurylens.services.alert;

import com.treasurylens.entities.alert.AlertEvent;
import com.treasurylens.entities.alert.AlertRule;
import com.treasurylens.entities.asset.Asset;
import com.treasurylens.entities.holding.Holding;
import com.treasurylens.entities.ledger.LedgerTransaction;
import com.treasurylens.entities.portfolio.Portfolio;
import com.treasurylens.entities.asset.PriceSnapshot;
import com.treasurylens.entities.user.User;
import com.treasurylens.enums.alert.AlertEventStatus;
import com.treasurylens.enums.alert.AlertRuleType;
import com.treasurylens.enums.alert.AlertSeverity;
import com.treasurylens.repositories.alert.AlertEventRepository;
import com.treasurylens.repositories.alert.AlertRuleRepository;
import com.treasurylens.repositories.holding.HoldingRepository;
import com.treasurylens.repositories.asset.PriceSnapshotRepository;
import com.treasurylens.repositories.user.UserRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * Evaluates user alert rules after market refresh (price-based rules) and on large transactions.
 * Thresholds are {@link BigDecimal} percentages for *_PCT rules (e.g. 5 means 5%) or absolute
 * currency amount for {@link AlertRuleType#UNUSUAL_TRANSACTION_SIZE}.
 */
@Service
public class AlertEvaluationService {

    private final AlertRuleRepository alertRuleRepository;
    private final AlertEventRepository alertEventRepository;
    private final HoldingRepository holdingRepository;
    private final UserRepository userRepository;
    private final PriceSnapshotRepository priceSnapshotRepository;

    public AlertEvaluationService(
            AlertRuleRepository alertRuleRepository,
            AlertEventRepository alertEventRepository,
            HoldingRepository holdingRepository,
            UserRepository userRepository,
            PriceSnapshotRepository priceSnapshotRepository) {
        this.alertRuleRepository = alertRuleRepository;
        this.alertEventRepository = alertEventRepository;
        this.holdingRepository = holdingRepository;
        this.userRepository = userRepository;
        this.priceSnapshotRepository = priceSnapshotRepository;
    }

    /** Run after prices are updated for all users that have holdings. */
    @Transactional
    public void evaluateAfterMarketRefresh() {
        List<Long> userIds = holdingRepository.findDistinctUserIdsWithHoldings();
        for (Long userId : userIds) {
            evaluateMarketRulesForUser(userId);
        }
    }

    @Transactional
    public void evaluateMarketRulesForUser(Long userId) {
        List<AlertRule> rules = alertRuleRepository.findByUserIdAndEnabledTrue(userId);
        List<Holding> holdings = holdingRepository.findByPortfolio_User_Id(userId);
        if (holdings.isEmpty()) {
            return;
        }
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            return;
        }

        Instant now = Instant.now();
        for (AlertRule rule : rules) {
            if (rule.getThresholdValue() == null) {
                continue;
            }
            switch (rule.getRuleType()) {
                case UNUSUAL_TRANSACTION_SIZE -> {
                    /* evaluated on transaction create */
                }
                case ASSET_CONCENTRATION -> checkConcentration(user, rule, holdings);
                case DAILY_PRICE_CHANGE -> checkDailyPriceChange(user, rule, holdings, now);
                case PORTFOLIO_DROP -> checkPortfolioDrop(user, rule, holdings, now);
            }
        }
    }

    @Transactional
    public void evaluateUnusualTransaction(Long userId, LedgerTransaction tx) {
        List<AlertRule> rules = alertRuleRepository.findByUserIdAndEnabledTrue(userId);
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            return;
        }
        for (AlertRule rule : rules) {
            if (rule.getRuleType() != AlertRuleType.UNUSUAL_TRANSACTION_SIZE || rule.getThresholdValue() == null) {
                continue;
            }
            BigDecimal th = rule.getThresholdValue();
            if (tx.getTotalAmount().abs().compareTo(th) > 0) {
                createEvent(
                        user,
                        rule,
                        tx.getPortfolio(),
                        tx.getAsset(),
                        rule.getSeverity(),
                        "Unusual transaction size",
                        "Transaction amount "
                                + tx.getTotalAmount().stripTrailingZeros()
                                + " exceeds threshold "
                                + th.stripTrailingZeros());
            }
        }
    }

    private void checkConcentration(User user, AlertRule rule, List<Holding> holdings) {
        BigDecimal total = BigDecimal.ZERO;
        for (Holding h : holdings) {
            total = total.add(holdingMarketValue(h));
        }
        if (total.compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }
        BigDecimal thresholdPct = rule.getThresholdValue();
        for (Holding h : holdings) {
            BigDecimal mv = holdingMarketValue(h);
            BigDecimal pct =
                    mv.divide(total, 8, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(100));
            if (pct.compareTo(thresholdPct) > 0) {
                createEvent(
                        user,
                        rule,
                        h.getPortfolio(),
                        h.getAsset(),
                        rule.getSeverity(),
                        "High concentration: " + h.getAsset().getSymbol(),
                        String.format(
                                "Position is %.2f%% of portfolio (threshold %.2f%%).",
                                pct, thresholdPct));
            }
        }
    }

    private void checkDailyPriceChange(User user, AlertRule rule, List<Holding> holdings, Instant now) {
        Instant ago24h = now.minus(24, ChronoUnit.HOURS);
        BigDecimal threshold = rule.getThresholdValue().abs();
        Set<Long> seen = new HashSet<>();
        for (Holding h : holdings) {
            Long assetId = h.getAsset().getId();
            if (!seen.add(assetId)) {
                continue;
            }
            Optional<BigDecimal> pNow = priceAsOf(assetId, now);
            Optional<BigDecimal> pPast = priceAsOf(assetId, ago24h);
            if (pNow.isEmpty() || pPast.isEmpty() || pPast.get().compareTo(BigDecimal.ZERO) == 0) {
                continue;
            }
            BigDecimal pct =
                    pNow
                            .get()
                            .subtract(pPast.get())
                            .divide(pPast.get(), 8, RoundingMode.HALF_UP)
                            .multiply(BigDecimal.valueOf(100));
            if (pct.abs().compareTo(threshold) > 0) {
                createEvent(
                        user,
                        rule,
                        h.getPortfolio(),
                        h.getAsset(),
                        rule.getSeverity(),
                        "Large daily move: " + h.getAsset().getSymbol(),
                        String.format(
                                "24h price change is %.2f%% (threshold %.2f%%).",
                                pct, threshold));
            }
        }
    }

    private void checkPortfolioDrop(User user, AlertRule rule, List<Holding> holdings, Instant now) {
        Instant past = now.minus(1, ChronoUnit.DAYS);
        BigDecimal vNow = portfolioValueAt(holdings, now);
        BigDecimal vPast = portfolioValueAt(holdings, past);
        if (vPast.compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }
        BigDecimal pctChange =
                vNow.subtract(vPast).divide(vPast, 8, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(100));
        BigDecimal threshold = rule.getThresholdValue();
        if (pctChange.compareTo(BigDecimal.ZERO) < 0 && pctChange.abs().compareTo(threshold) > 0) {
            createEvent(
                    user,
                    rule,
                    null,
                    null,
                    rule.getSeverity(),
                    "Portfolio drawdown",
                    String.format(
                            "Estimated portfolio change over ~1 day: %.2f%% (loss threshold %.2f%%).",
                            pctChange, threshold));
        }
    }

    private void createEvent(
            User user,
            AlertRule rule,
            Portfolio portfolio,
            Asset asset,
            AlertSeverity severity,
            String title,
            String description) {
        AlertEvent e = new AlertEvent();
        e.setUser(user);
        e.setRule(rule);
        e.setPortfolio(portfolio);
        e.setAsset(asset);
        e.setSeverity(severity);
        e.setTitle(title);
        e.setDescription(description);
        e.setStatus(AlertEventStatus.OPEN);
        e.setTriggeredAt(Instant.now());
        alertEventRepository.save(e);
    }

    private BigDecimal holdingMarketValue(Holding h) {
        if (h.getMarketValue() != null) {
            return h.getMarketValue();
        }
        if (h.getCurrentPrice() != null && h.getQuantity() != null) {
            return h.getQuantity().multiply(h.getCurrentPrice());
        }
        return BigDecimal.ZERO;
    }

    private BigDecimal portfolioValueAt(List<Holding> holdings, Instant asOf) {
        BigDecimal sum = BigDecimal.ZERO;
        for (Holding h : holdings) {
            BigDecimal q = h.getQuantity();
            if (q == null) {
                continue;
            }
            Optional<BigDecimal> px = priceAsOf(h.getAsset().getId(), asOf);
            BigDecimal p = px.orElse(h.getCurrentPrice());
            if (p == null) {
                continue;
            }
            sum = sum.add(q.multiply(p));
        }
        return sum.setScale(8, RoundingMode.HALF_UP);
    }

    private Optional<BigDecimal> priceAsOf(Long assetId, Instant asOf) {
        List<PriceSnapshot> snaps =
                priceSnapshotRepository.findAsOf(assetId, asOf, PageRequest.of(0, 1));
        if (snaps.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(snaps.get(0).getPrice());
    }
}
