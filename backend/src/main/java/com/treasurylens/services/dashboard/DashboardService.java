package com.treasurylens.services.dashboard;

import com.treasurylens.services.auth.AuthService;

import com.treasurylens.dtos.dashboard.DashboardAllocationResponse;
import com.treasurylens.dtos.dashboard.DashboardAllocationResponse.AllocationSlice;
import com.treasurylens.dtos.dashboard.DashboardPerformanceResponse;
import com.treasurylens.dtos.dashboard.DashboardPerformanceResponse.PeriodReturn;
import com.treasurylens.dtos.dashboard.DashboardPortfolioHistoryResponse;
import com.treasurylens.dtos.dashboard.DashboardPortfolioHistoryResponse.Point;
import com.treasurylens.dtos.dashboard.DashboardSummaryResponse;
import com.treasurylens.dtos.dashboard.DashboardTopMoversResponse;
import com.treasurylens.dtos.dashboard.DashboardTopMoversResponse.MoverRow;
import com.treasurylens.entities.asset.Asset;
import com.treasurylens.entities.holding.Holding;
import com.treasurylens.entities.asset.PriceSnapshot;
import com.treasurylens.entities.user.User;
import com.treasurylens.enums.asset.AssetType;
import com.treasurylens.repositories.holding.HoldingRepository;
import com.treasurylens.repositories.ledger.LedgerTransactionRepository;
import com.treasurylens.repositories.portfolio.PortfolioRepository;
import com.treasurylens.repositories.asset.PriceSnapshotRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
@Service
public class DashboardService {

    private static final String PERFORMANCE_NOTE =
            "Returns use historical price snapshots and assume position sizes are unchanged over each window.";

    private final AuthService authService;
    private final PortfolioRepository portfolioRepository;
    private final HoldingRepository holdingRepository;
    private final LedgerTransactionRepository ledgerTransactionRepository;
    private final PriceSnapshotRepository priceSnapshotRepository;

    public DashboardService(
            AuthService authService,
            PortfolioRepository portfolioRepository,
            HoldingRepository holdingRepository,
            LedgerTransactionRepository ledgerTransactionRepository,
            PriceSnapshotRepository priceSnapshotRepository) {
        this.authService = authService;
        this.portfolioRepository = portfolioRepository;
        this.holdingRepository = holdingRepository;
        this.ledgerTransactionRepository = ledgerTransactionRepository;
        this.priceSnapshotRepository = priceSnapshotRepository;
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse summary() {
        User user = authService.requireCurrentUser();
        long userId = user.getId();
        int portfolioCount = portfolioRepository.findByUserId(userId).size();
        List<Holding> holdings = holdingRepository.findByPortfolio_User_IdAndPortfolio_LeagueIsNull(userId);
        int holdingCount = holdings.size();
        Instant since30 = Instant.now().minus(30, ChronoUnit.DAYS);
        long txCount = ledgerTransactionRepository.countByUserSince(userId, since30);

        BigDecimal totalMv = currentPortfolioValue(holdings);
        BigDecimal costBasis = totalCostBasis(holdings);
        BigDecimal unrealized = unrealizedPnl(holdings);

        BigDecimal ch1 = pctChangeVsPast(holdings, 1, ChronoUnit.DAYS);
        BigDecimal ch7 = pctChangeVsPast(holdings, 7, ChronoUnit.DAYS);
        BigDecimal ch30 = pctChangeVsPast(holdings, 30, ChronoUnit.DAYS);

        Instant now = Instant.now();
        BigDecimal dailyPnl = dollarMoveVsPast(holdings, now, 1, ChronoUnit.DAYS);
        BigDecimal weeklyPnl = dollarMoveVsPast(holdings, now, 7, ChronoUnit.DAYS);
        BigDecimal[] cash = cashReserve(holdings, totalMv);
        Integer riskScore = concentrationRiskScore(holdings, totalMv);

        return new DashboardSummaryResponse(
                portfolioCount,
                holdingCount,
                txCount,
                totalMv,
                costBasis,
                unrealized,
                ch1,
                ch7,
                ch30,
                dailyPnl,
                weeklyPnl,
                cash[0],
                cash[1],
                riskScore);
    }

    @Transactional(readOnly = true)
    public DashboardPerformanceResponse performance() {
        User user = authService.requireCurrentUser();
        List<Holding> holdings = holdingRepository.findByPortfolio_User_IdAndPortfolio_LeagueIsNull(user.getId());
        List<PeriodReturn> periods =
                List.of(
                        new PeriodReturn("1D", pctChangeVsPast(holdings, 1, ChronoUnit.DAYS)),
                        new PeriodReturn("7D", pctChangeVsPast(holdings, 7, ChronoUnit.DAYS)),
                        new PeriodReturn("30D", pctChangeVsPast(holdings, 30, ChronoUnit.DAYS)),
                        new PeriodReturn("90D", pctChangeVsPast(holdings, 90, ChronoUnit.DAYS)),
                        new PeriodReturn("365D", pctChangeVsPast(holdings, 365, ChronoUnit.DAYS)));
        return new DashboardPerformanceResponse(periods, PERFORMANCE_NOTE);
    }

    @Transactional(readOnly = true)
    public DashboardAllocationResponse allocation() {
        User user = authService.requireCurrentUser();
        List<Holding> holdings = holdingRepository.findByPortfolio_User_IdAndPortfolio_LeagueIsNull(user.getId());
        BigDecimal total = currentPortfolioValue(holdings);
        if (total.compareTo(BigDecimal.ZERO) <= 0) {
            return new DashboardAllocationResponse(List.of(), List.of());
        }

        Map<AssetType, BigDecimal> byType = new HashMap<>();
        Map<Long, BigDecimal> byAssetId = new HashMap<>();
        Map<Long, Asset> assets = new HashMap<>();

        for (Holding h : holdings) {
            BigDecimal mv = holdingMarketValue(h);
            Asset a = h.getAsset();
            assets.putIfAbsent(a.getId(), a);
            byAssetId.merge(a.getId(), mv, BigDecimal::add);
            byType.merge(a.getType(), mv, BigDecimal::add);
        }

        List<AllocationSlice> typeSlices =
                byType.entrySet().stream()
                        .map(
                                e ->
                                        new AllocationSlice(
                                                e.getKey().name(),
                                                e.getKey().name(),
                                                e.getValue().setScale(8, RoundingMode.HALF_UP),
                                                weightPct(e.getValue(), total)))
                        .sorted(Comparator.comparing(AllocationSlice::value).reversed())
                        .toList();

        List<AllocationSlice> symbolSlices =
                byAssetId.entrySet().stream()
                        .map(
                                e -> {
                                    Asset a = assets.get(e.getKey());
                                    return new AllocationSlice(
                                            a.getSymbol(),
                                            a.getName(),
                                            e.getValue().setScale(8, RoundingMode.HALF_UP),
                                            weightPct(e.getValue(), total));
                                })
                        .sorted(Comparator.comparing(AllocationSlice::value).reversed())
                        .limit(15)
                        .toList();

        return new DashboardAllocationResponse(typeSlices, symbolSlices);
    }

    @Transactional(readOnly = true)
    public DashboardTopMoversResponse topMovers() {
        User user = authService.requireCurrentUser();
        List<Holding> holdings = holdingRepository.findByPortfolio_User_IdAndPortfolio_LeagueIsNull(user.getId());
        Instant now = Instant.now();
        Instant ago24h = now.minus(24, ChronoUnit.HOURS);

        Map<Long, BigDecimal> mvByAsset = new HashMap<>();
        Map<Long, Asset> assetById = new HashMap<>();
        for (Holding h : holdings) {
            Asset a = h.getAsset();
            assetById.putIfAbsent(a.getId(), a);
            mvByAsset.merge(a.getId(), holdingMarketValue(h), BigDecimal::add);
        }

        List<MoverRow> rows = new ArrayList<>();
        for (Long assetId : assetById.keySet()) {
            Asset asset = assetById.get(assetId);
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
                            .multiply(BigDecimal.valueOf(100))
                            .setScale(4, RoundingMode.HALF_UP);
            rows.add(
                    new MoverRow(
                            asset.getSymbol(),
                            asset.getName(),
                            pct,
                            mvByAsset.getOrDefault(assetId, BigDecimal.ZERO).setScale(8, RoundingMode.HALF_UP),
                            asset.getType().name()));
        }

        List<MoverRow> gainers =
                rows.stream()
                        .filter(r -> r.change24hPct().compareTo(BigDecimal.ZERO) > 0)
                        .sorted(Comparator.comparing(MoverRow::change24hPct).reversed())
                        .limit(5)
                        .toList();

        List<MoverRow> losers =
                rows.stream()
                        .filter(r -> r.change24hPct().compareTo(BigDecimal.ZERO) < 0)
                        .sorted(Comparator.comparing(MoverRow::change24hPct))
                        .limit(5)
                        .toList();

        return new DashboardTopMoversResponse(gainers, losers);
    }

    /**
     * One portfolio total per calendar day (midday UTC), valued from stored price snapshots via {@link
     * #portfolioValueAt} (same basis as period returns).
     */
    @Transactional(readOnly = true)
    public DashboardPortfolioHistoryResponse portfolioHistory(int days) {
        User user = authService.requireCurrentUser();
        List<Holding> holdings = holdingRepository.findByPortfolio_User_IdAndPortfolio_LeagueIsNull(user.getId());
        int d = Math.min(Math.max(days, 1), 366);
        ZoneOffset utc = ZoneOffset.UTC;
        LocalDate end = LocalDate.now(utc);
        List<Point> points = new ArrayList<>();
        for (int i = d - 1; i >= 0; i--) {
            LocalDate date = end.minusDays(i);
            Instant t = date.atStartOfDay(utc).plus(12, ChronoUnit.HOURS).toInstant();
            BigDecimal v = portfolioValueAt(holdings, t);
            points.add(new Point(t, v));
        }
        return new DashboardPortfolioHistoryResponse(points, PERFORMANCE_NOTE);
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

    private BigDecimal currentPortfolioValue(List<Holding> holdings) {
        if (holdings.isEmpty()) {
            return BigDecimal.ZERO.setScale(8, RoundingMode.HALF_UP);
        }
        boolean allMv = holdings.stream().allMatch(h -> h.getMarketValue() != null);
        if (allMv) {
            return holdings.stream()
                    .map(Holding::getMarketValue)
                    .reduce(BigDecimal.ZERO, BigDecimal::add)
                    .setScale(8, RoundingMode.HALF_UP);
        }
        return portfolioValueAt(holdings, Instant.now());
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

    private BigDecimal totalCostBasis(List<Holding> holdings) {
        BigDecimal sum = BigDecimal.ZERO;
        int n = 0;
        for (Holding h : holdings) {
            if (h.getAverageCost() == null || h.getQuantity() == null) {
                continue;
            }
            sum = sum.add(h.getQuantity().multiply(h.getAverageCost()));
            n++;
        }
        return n == 0 ? null : sum.setScale(8, RoundingMode.HALF_UP);
    }

    private BigDecimal unrealizedPnl(List<Holding> holdings) {
        BigDecimal sum = BigDecimal.ZERO;
        int n = 0;
        for (Holding h : holdings) {
            if (h.getAverageCost() == null || h.getQuantity() == null) {
                continue;
            }
            BigDecimal mv = holdingMarketValue(h);
            BigDecimal cost = h.getQuantity().multiply(h.getAverageCost());
            sum = sum.add(mv.subtract(cost));
            n++;
        }
        return n == 0 ? null : sum.setScale(8, RoundingMode.HALF_UP);
    }

    private BigDecimal pctChangeVsPast(List<Holding> holdings, long amount, ChronoUnit unit) {
        if (holdings.isEmpty()) {
            return null;
        }
        Instant now = Instant.now();
        Instant past = now.minus(amount, unit);
        BigDecimal vNow = portfolioValueAt(holdings, now);
        BigDecimal vPast = portfolioValueAt(holdings, past);
        if (vPast.compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }
        return vNow
                .subtract(vPast)
                .divide(vPast, 8, RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(100))
                .setScale(4, RoundingMode.HALF_UP);
    }

    private static BigDecimal weightPct(BigDecimal part, BigDecimal total) {
        if (total.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        }
        return part
                .divide(total, 8, RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(100))
                .setScale(4, RoundingMode.HALF_UP);
    }

    /** [0] = cash % of total, [1] = cash USD; zeros when no book. */
    private BigDecimal[] cashReserve(List<Holding> holdings, BigDecimal totalMv) {
        if (holdings.isEmpty() || totalMv == null || totalMv.compareTo(BigDecimal.ZERO) <= 0) {
            return new BigDecimal[] {
                BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP),
                BigDecimal.ZERO.setScale(8, RoundingMode.HALF_UP)
            };
        }
        BigDecimal cashUsd = BigDecimal.ZERO;
        for (Holding h : holdings) {
            if (h.getAsset().getType() != AssetType.CASH) {
                continue;
            }
            cashUsd = cashUsd.add(holdingMarketValue(h));
        }
        BigDecimal pct =
                cashUsd
                        .divide(totalMv, 8, RoundingMode.HALF_UP)
                        .multiply(BigDecimal.valueOf(100))
                        .setScale(4, RoundingMode.HALF_UP);
        return new BigDecimal[] {pct, cashUsd.setScale(8, RoundingMode.HALF_UP)};
    }

    /**
     * Herfindahl index on asset-level weights (0–1), scaled to 0–100 for readability. Higher = more concentrated
     * book.
     */
    private Integer concentrationRiskScore(List<Holding> holdings, BigDecimal totalMv) {
        if (holdings.isEmpty() || totalMv == null || totalMv.compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }
        Map<Long, BigDecimal> mvByAsset = new HashMap<>();
        for (Holding h : holdings) {
            Long id = h.getAsset().getId();
            mvByAsset.merge(id, holdingMarketValue(h), BigDecimal::add);
        }
        BigDecimal hhi = BigDecimal.ZERO;
        for (BigDecimal mv : mvByAsset.values()) {
            BigDecimal w = mv.divide(totalMv, 8, RoundingMode.HALF_UP);
            hhi = hhi.add(w.multiply(w));
        }
        int score = hhi.multiply(BigDecimal.valueOf(100)).setScale(0, RoundingMode.HALF_UP).intValue();
        return Math.min(100, Math.max(0, score));
    }

    private BigDecimal dollarMoveVsPast(List<Holding> holdings, Instant now, long amount, ChronoUnit unit) {
        if (holdings.isEmpty()) {
            return null;
        }
        BigDecimal vNow = portfolioValueAt(holdings, now);
        BigDecimal vPast = portfolioValueAt(holdings, now.minus(amount, unit));
        if (vPast == null || vPast.compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }
        return vNow.subtract(vPast).setScale(8, RoundingMode.HALF_UP);
    }
}
