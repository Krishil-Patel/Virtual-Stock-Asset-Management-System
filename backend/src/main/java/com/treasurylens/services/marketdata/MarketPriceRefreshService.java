package com.treasurylens.services.marketdata;

import com.treasurylens.dtos.market.MarketRefreshResponse;
import com.treasurylens.entities.asset.Asset;
import com.treasurylens.entities.asset.PriceSnapshot;
import com.treasurylens.enums.asset.AssetType;
import com.treasurylens.repositories.asset.AssetRepository;
import com.treasurylens.repositories.holding.HoldingRepository;
import com.treasurylens.repositories.asset.PriceSnapshotRepository;
import com.treasurylens.services.alert.AlertEvaluationService;
import com.treasurylens.services.holding.HoldingService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class MarketPriceRefreshService {

    private static final Logger log = LoggerFactory.getLogger(MarketPriceRefreshService.class);

    private final HoldingRepository holdingRepository;
    private final AssetRepository assetRepository;
    private final PriceSnapshotRepository priceSnapshotRepository;
    private final HoldingService holdingService;
    private final CoinGeckoClient coinGeckoClient;
    private final CoinGeckoIdResolver coinGeckoIdResolver;
    private final FinnhubStockClient finnhubStockClient;
    private final AlertEvaluationService alertEvaluationService;

    public MarketPriceRefreshService(
            HoldingRepository holdingRepository,
            AssetRepository assetRepository,
            PriceSnapshotRepository priceSnapshotRepository,
            HoldingService holdingService,
            CoinGeckoClient coinGeckoClient,
            CoinGeckoIdResolver coinGeckoIdResolver,
            FinnhubStockClient finnhubStockClient,
            AlertEvaluationService alertEvaluationService) {
        this.holdingRepository = holdingRepository;
        this.assetRepository = assetRepository;
        this.priceSnapshotRepository = priceSnapshotRepository;
        this.holdingService = holdingService;
        this.coinGeckoClient = coinGeckoClient;
        this.coinGeckoIdResolver = coinGeckoIdResolver;
        this.finnhubStockClient = finnhubStockClient;
        this.alertEvaluationService = alertEvaluationService;
    }

    /**
     * @param symbolFilter empty = all assets that appear in at least one holding; otherwise symbols
     *     (case-insensitive).
     */
    @Transactional
    public MarketRefreshResponse refresh(List<String> symbolFilter) {
        List<String> messages = new ArrayList<>();
        List<Long> assetIds = holdingRepository.findDistinctAssetIdsReferenced();
        if (assetIds.isEmpty()) {
            return new MarketRefreshResponse(0, 0, 0, List.of("No holdings yet; nothing to price."));
        }

        List<Asset> assets = assetRepository.findAllById(assetIds);
        Set<String> filter =
                symbolFilter == null || symbolFilter.isEmpty()
                        ? Set.of()
                        : symbolFilter.stream()
                                .map(s -> s.trim().toUpperCase(Locale.ROOT))
                                .filter(s -> !s.isEmpty())
                                .collect(Collectors.toSet());

        List<Asset> work =
                assets.stream()
                        .filter(Asset::isActive)
                        .filter(a -> a.getType() == AssetType.CRYPTO || a.getType() == AssetType.STOCK)
                        .filter(
                                a ->
                                        filter.isEmpty()
                                                || filter.contains(
                                                        a.getSymbol().trim().toUpperCase(Locale.ROOT)))
                        .toList();

        int applied = 0;
        int failures = 0;

        int cryptoApplied = applyCryptoPrices(work, messages);
        applied += cryptoApplied;
        int cryptoTargets = (int) work.stream().filter(a -> a.getType() == AssetType.CRYPTO).count();
        failures += cryptoTargets - cryptoApplied;

        for (Asset asset : work) {
            if (asset.getType() != AssetType.STOCK) {
                continue;
            }
            Optional<BigDecimal> px = finnhubStockClient.fetchUsdPrice(asset.getSymbol());
            if (px.isEmpty()) {
                failures++;
                messages.add("No stock quote for " + asset.getSymbol());
                continue;
            }
            persistSnapshotAndHoldings(asset, px.get(), "finnhub");
            applied++;
        }

        alertEvaluationService.evaluateAfterMarketRefresh();

        return new MarketRefreshResponse(work.size(), applied, failures, messages);
    }

    /** Returns number of crypto assets successfully priced. */
    private int applyCryptoPrices(List<Asset> work, List<String> messages) {
        List<Asset> cryptos = work.stream().filter(a -> a.getType() == AssetType.CRYPTO).toList();
        if (cryptos.isEmpty()) {
            return 0;
        }

        Map<Long, String> assetIdToCg = new HashMap<>();
        Set<String> uniqueIds = new HashSet<>();
        for (Asset a : cryptos) {
            Optional<String> cg = coinGeckoIdResolver.resolveCoinGeckoId(a);
            if (cg.isEmpty()) {
                messages.add(
                        "Set asset.externalId to CoinGecko id or add symbol to app.marketdata.coingecko-symbol-map: "
                                + a.getSymbol());
                continue;
            }
            assetIdToCg.put(a.getId(), cg.get());
            uniqueIds.add(cg.get());
        }

        if (uniqueIds.isEmpty()) {
            return 0;
        }

        Map<String, BigDecimal> prices = coinGeckoClient.fetchUsdPrices(uniqueIds);
        int ok = 0;
        for (Asset a : cryptos) {
            String cg = assetIdToCg.get(a.getId());
            if (cg == null) {
                continue;
            }
            BigDecimal p = prices.get(cg);
            if (p == null || p.compareTo(BigDecimal.ZERO) <= 0) {
                messages.add("No CoinGecko USD price for " + a.getSymbol() + " (" + cg + ")");
                log.debug("CoinGecko missing price for id {}", cg);
                continue;
            }
            persistSnapshotAndHoldings(a, p, "coingecko");
            ok++;
        }
        return ok;
    }

    private void persistSnapshotAndHoldings(Asset asset, BigDecimal price, String provider) {
        Instant now = Instant.now();
        PriceSnapshot snap = new PriceSnapshot();
        snap.setAsset(asset);
        snap.setPrice(price);
        snap.setTimestamp(now);
        snap.setSourceProvider(provider);
        priceSnapshotRepository.save(snap);
        holdingService.applyLatestPriceToHoldings(asset.getId(), price);
    }
}
