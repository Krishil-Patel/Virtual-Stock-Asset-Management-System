package com.treasurylens.services.asset;

import com.treasurylens.services.auth.AuthService;

import com.treasurylens.dtos.asset.AssetOverviewResponse;
import com.treasurylens.dtos.asset.AssetPositionRowResponse;
import com.treasurylens.dtos.asset.AssetPriceHistoryResponse;
import com.treasurylens.dtos.asset.AssetPricePointResponse;
import com.treasurylens.entities.asset.Asset;
import com.treasurylens.entities.holding.Holding;
import com.treasurylens.entities.asset.PriceSnapshot;
import com.treasurylens.entities.user.User;
import com.treasurylens.enums.asset.AssetType;
import com.treasurylens.services.marketdata.FinnhubStockClient;
import com.treasurylens.services.marketdata.YahooFinanceChartClient;
import com.treasurylens.repositories.asset.AssetRepository;
import com.treasurylens.repositories.holding.HoldingRepository;
import com.treasurylens.repositories.asset.PriceSnapshotRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
public class AssetService {

    private static final int MAX_CHART_POINTS = 450;

    private final AuthService authService;
    private final AssetRepository assetRepository;
    private final HoldingRepository holdingRepository;
    private final PriceSnapshotRepository priceSnapshotRepository;
    private final YahooFinanceChartClient yahooFinanceChartClient;

    public AssetService(
            AuthService authService,
            AssetRepository assetRepository,
            HoldingRepository holdingRepository,
            PriceSnapshotRepository priceSnapshotRepository,
            YahooFinanceChartClient yahooFinanceChartClient) {
        this.authService = authService;
        this.assetRepository = assetRepository;
        this.holdingRepository = holdingRepository;
        this.priceSnapshotRepository = priceSnapshotRepository;
        this.yahooFinanceChartClient = yahooFinanceChartClient;
    }

    @Transactional(readOnly = true)
    public AssetOverviewResponse overview(String symbol) {
        User user = authService.requireCurrentUser();
        Asset asset =
                assetRepository
                        .findBySymbolIgnoreCase(symbol.trim())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Asset not found"));

        List<Holding> allHoldings = holdingRepository.findByPortfolio_User_Id(user.getId());
        List<Holding> rows =
                allHoldings.stream().filter(h -> h.getAsset().getId().equals(asset.getId())).toList();
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "You have no position in this asset");
        }

        BigDecimal totalBook = currentPortfolioValue(allHoldings);
        BigDecimal totalQty = BigDecimal.ZERO;
        BigDecimal totalMv = BigDecimal.ZERO;
        BigDecimal totalCost = BigDecimal.ZERO;
        List<AssetPositionRowResponse> positions = new ArrayList<>();

        for (Holding h : rows) {
            BigDecimal q = h.getQuantity();
            if (q == null) {
                continue;
            }
            BigDecimal mv = holdingMarketValue(h);
            totalQty = totalQty.add(q);
            totalMv = totalMv.add(mv);
            if (h.getAverageCost() != null) {
                totalCost = totalCost.add(q.multiply(h.getAverageCost()));
            }
            BigDecimal avg = h.getAverageCost();
            BigDecimal px = h.getCurrentPrice();
            positions.add(
                    new AssetPositionRowResponse(
                            h.getPortfolio().getId(),
                            h.getPortfolio().getName(),
                            q.setScale(8, RoundingMode.HALF_UP),
                            avg != null ? avg.setScale(8, RoundingMode.HALF_UP) : null,
                            px != null ? px.setScale(8, RoundingMode.HALF_UP) : null,
                            mv.setScale(8, RoundingMode.HALF_UP)));
        }

        BigDecimal wac =
                totalQty.compareTo(BigDecimal.ZERO) > 0 && totalCost.compareTo(BigDecimal.ZERO) > 0
                        ? totalCost.divide(totalQty, 8, RoundingMode.HALF_UP)
                        : null;

        BigDecimal unrealized =
                totalCost.compareTo(BigDecimal.ZERO) > 0 ? totalMv.subtract(totalCost).setScale(8, RoundingMode.HALF_UP) : null;

        BigDecimal pctBook =
                totalBook.compareTo(BigDecimal.ZERO) > 0
                        ? totalMv
                                .divide(totalBook, 8, RoundingMode.HALF_UP)
                                .multiply(BigDecimal.valueOf(100))
                                .setScale(4, RoundingMode.HALF_UP)
                        : null;

        Instant now = Instant.now();
        Optional<BigDecimal> pNow = priceAsOf(asset.getId(), now);
        Optional<BigDecimal> pPast = priceAsOf(asset.getId(), now.minus(24, ChronoUnit.HOURS));
        BigDecimal change24h = null;
        if (pNow.isPresent() && pPast.isPresent() && pPast.get().compareTo(BigDecimal.ZERO) != 0) {
            change24h =
                    pNow
                            .get()
                            .subtract(pPast.get())
                            .divide(pPast.get(), 8, RoundingMode.HALF_UP)
                            .multiply(BigDecimal.valueOf(100))
                            .setScale(4, RoundingMode.HALF_UP);
        }

        Optional<PriceSnapshot> latestSnap = priceSnapshotRepository.findTopByAsset_IdOrderByTimestampDesc(asset.getId());
        BigDecimal lastPrice = pNow.orElse(rows.get(0).getCurrentPrice());
        Instant lastAt = latestSnap.map(PriceSnapshot::getTimestamp).orElse(null);

        return new AssetOverviewResponse(
                asset.getId(),
                asset.getSymbol(),
                asset.getName(),
                asset.getType(),
                lastPrice != null ? lastPrice.setScale(8, RoundingMode.HALF_UP) : null,
                lastAt,
                change24h,
                totalQty.setScale(8, RoundingMode.HALF_UP),
                wac,
                totalMv.setScale(8, RoundingMode.HALF_UP),
                unrealized,
                pctBook,
                positions);
    }

    @Transactional(readOnly = true)
    public AssetPriceHistoryResponse priceHistory(String symbol, String rangeKey) {
        User user = authService.requireCurrentUser();
        Asset asset =
                assetRepository
                        .findBySymbolIgnoreCase(symbol.trim())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Asset not found"));

        List<Holding> allHoldings = holdingRepository.findByPortfolio_User_Id(user.getId());
        boolean hasPosition =
                allHoldings.stream().anyMatch(h -> h.getAsset().getId().equals(asset.getId()));
        if (!hasPosition) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "You have no position in this asset");
        }

        String range = normalizeRange(rangeKey);
        Instant now = Instant.now();
        Instant from = historyFrom(range, now);

        if (asset.getType() == AssetType.STOCK || asset.getType() == AssetType.CRYPTO) {
            // Finnhub free tier typically has /quote but not /stock/candle — use Yahoo for OHLC (no API key).
            // Crypto uses Yahoo pairs (e.g. BTC → BTC-USD); same v8 chart endpoint as equities.
            String res = FinnhubStockClient.stockChartResolution(range);
            YahooFinanceChartClient.YahooChartResult yahoo =
                    yahooFinanceChartClient.fetchChart(asset.getSymbol(), asset.getType(), range, from);
            List<FinnhubStockClient.OhlcBar> bars =
                    FinnhubStockClient.anchorStockBarsToLiveQuote(
                            yahoo.bars(), res, yahoo.regularMarketPrice(), now);
            if (!bars.isEmpty()) {
                List<AssetPricePointResponse> pts =
                        bars.stream()
                                .map(
                                        b ->
                                                new AssetPricePointResponse(
                                                        b.timestamp(),
                                                        b.close().setScale(8, RoundingMode.HALF_UP)))
                                .toList();
                return new AssetPriceHistoryResponse(range, downsamplePoints(pts, MAX_CHART_POINTS));
            }
        }

        List<PriceSnapshot> snaps =
                priceSnapshotRepository.findByAsset_IdAndTimestampGreaterThanEqualOrderByTimestampAsc(
                        asset.getId(), from);
        List<AssetPricePointResponse> points = downsample(snaps, MAX_CHART_POINTS);
        return new AssetPriceHistoryResponse(range, points);
    }

    private static String normalizeRange(String raw) {
        if (raw == null || raw.isBlank()) {
            return "30D";
        }
        String u = raw.trim().toUpperCase();
        return switch (u) {
            case "1D", "7D", "30D", "90D", "1Y", "MAX" -> u;
            default -> "30D";
        };
    }

    /** Lower bound for snapshot-based history when Yahoo OHLC is unavailable. */
    private static Instant historyFrom(String range, Instant now) {
        return switch (range) {
            case "1D" -> now.minus(1, ChronoUnit.DAYS);
            case "7D" -> now.minus(7, ChronoUnit.DAYS);
            case "30D" -> now.minus(30, ChronoUnit.DAYS);
            case "90D" -> now.minus(90, ChronoUnit.DAYS);
            case "1Y" -> now.minus(365, ChronoUnit.DAYS);
            case "MAX" -> now.minus(3 * 365, ChronoUnit.DAYS);
            default -> now.minus(30, ChronoUnit.DAYS);
        };
    }

    private List<AssetPricePointResponse> downsample(List<PriceSnapshot> snaps, int maxPoints) {
        if (snaps.isEmpty()) {
            return List.of();
        }
        if (snaps.size() <= maxPoints) {
            return snaps.stream()
                    .map(
                            s ->
                                    new AssetPricePointResponse(
                                            s.getTimestamp(), s.getPrice().setScale(8, RoundingMode.HALF_UP)))
                    .toList();
        }
        List<AssetPricePointResponse> out = new ArrayList<>(maxPoints);
        double step = (snaps.size() - 1) / (double) (maxPoints - 1);
        for (int i = 0; i < maxPoints; i++) {
            int idx = (int) Math.round(i * step);
            idx = Math.min(idx, snaps.size() - 1);
            PriceSnapshot s = snaps.get(idx);
            out.add(
                    new AssetPricePointResponse(
                            s.getTimestamp(), s.getPrice().setScale(8, RoundingMode.HALF_UP)));
        }
        return out;
    }

    private static List<AssetPricePointResponse> downsamplePoints(List<AssetPricePointResponse> points, int maxPoints) {
        if (points.isEmpty()) {
            return List.of();
        }
        if (points.size() <= maxPoints) {
            return points;
        }
        List<AssetPricePointResponse> out = new ArrayList<>(maxPoints);
        double step = (points.size() - 1) / (double) (maxPoints - 1);
        for (int i = 0; i < maxPoints; i++) {
            int idx = (int) Math.round(i * step);
            idx = Math.min(idx, points.size() - 1);
            out.add(points.get(idx));
        }
        AssetPricePointResponse last = points.get(points.size() - 1);
        if (!out.get(out.size() - 1).timestamp().equals(last.timestamp())) {
            out.set(out.size() - 1, last);
        }
        return out;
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
        BigDecimal sum = BigDecimal.ZERO;
        for (Holding h : holdings) {
            sum = sum.add(holdingMarketValue(h));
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
