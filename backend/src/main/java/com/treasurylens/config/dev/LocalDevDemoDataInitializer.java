package com.treasurylens.config.dev;

import com.treasurylens.config.marketdata.MarketDataProperties;

import com.treasurylens.entities.asset.Asset;
import com.treasurylens.entities.holding.Holding;
import com.treasurylens.entities.portfolio.Portfolio;
import com.treasurylens.entities.asset.PriceSnapshot;
import com.treasurylens.entities.user.User;
import com.treasurylens.enums.asset.AssetType;
import com.treasurylens.services.marketdata.CoinGeckoClient;
import com.treasurylens.services.marketdata.FinnhubStockClient;
import com.treasurylens.services.marketdata.YahooFinanceChartClient;
import com.treasurylens.repositories.asset.AssetRepository;
import com.treasurylens.repositories.holding.HoldingRepository;
import com.treasurylens.repositories.portfolio.PortfolioRepository;
import com.treasurylens.repositories.asset.PriceSnapshotRepository;
import com.treasurylens.repositories.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * Seeds a demo portfolio and holdings. Stocks: daily history from Yahoo Finance (no key); current
 * mark from Finnhub {@code /quote} when {@code STOCK_API_KEY} is set. Crypto: CoinGecko. Otherwise
 * synthetic multipliers.
 */
@Component
@Profile("local")
@Order(100)
public class LocalDevDemoDataInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(LocalDevDemoDataInitializer.class);

    private static final String DEMO_USER_EMAIL = "dev@treasurylens.local";
    private static final String DEMO_PORTFOLIO_NAME = "Demo portfolio";
    private static final String SNAPSHOT_SOURCE = "demo-seed";

    private final UserRepository userRepository;
    private final PortfolioRepository portfolioRepository;
    private final AssetRepository assetRepository;
    private final HoldingRepository holdingRepository;
    private final PriceSnapshotRepository priceSnapshotRepository;
    private final FinnhubStockClient finnhubStockClient;
    private final YahooFinanceChartClient yahooFinanceChartClient;
    private final CoinGeckoClient coinGeckoClient;
    private final MarketDataProperties marketDataProperties;
    private final TransactionTemplate transactionTemplate;

    public LocalDevDemoDataInitializer(
            UserRepository userRepository,
            PortfolioRepository portfolioRepository,
            AssetRepository assetRepository,
            HoldingRepository holdingRepository,
            PriceSnapshotRepository priceSnapshotRepository,
            FinnhubStockClient finnhubStockClient,
            YahooFinanceChartClient yahooFinanceChartClient,
            CoinGeckoClient coinGeckoClient,
            MarketDataProperties marketDataProperties,
            PlatformTransactionManager transactionManager) {
        this.userRepository = userRepository;
        this.portfolioRepository = portfolioRepository;
        this.assetRepository = assetRepository;
        this.holdingRepository = holdingRepository;
        this.priceSnapshotRepository = priceSnapshotRepository;
        this.finnhubStockClient = finnhubStockClient;
        this.yahooFinanceChartClient = yahooFinanceChartClient;
        this.coinGeckoClient = coinGeckoClient;
        this.marketDataProperties = marketDataProperties;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    @Override
    public void run(ApplicationArguments args) {
        if (holdingRepository.count() > 0) {
            return;
        }
        if (userRepository.findByEmail(DEMO_USER_EMAIL).isEmpty()) {
            return;
        }

        Line[] lines =
                new Line[] {
                    new Line("AAPL", "Apple Inc.", AssetType.STOCK, bd("10"), bd("175"), bd("195")),
                    new Line("MSFT", "Microsoft Corp.", AssetType.STOCK, bd("5"), bd("380"), bd("420")),
                    new Line("GOOGL", "Alphabet Inc.", AssetType.STOCK, bd("8"), bd("130"), bd("155")),
                    new Line("BTC", "Bitcoin", AssetType.CRYPTO, bd("0.15"), bd("60000"), bd("68000")),
                    new Line("ETH", "Ethereum", AssetType.CRYPTO, bd("2"), bd("2800"), bd("3200")),
                    new Line("CASH", "Cash sweep", AssetType.CASH, bd("1"), bd("5000"), bd("5000")),
                };

        Instant now = Instant.now();
        Instant stockFrom = now.minus(120, ChronoUnit.DAYS);

        List<FetchPack> packs = new ArrayList<>();
        for (Line line : lines) {
            List<FinnhubStockClient.OhlcBar> bars = List.of();
            List<CoinGeckoClient.ChartPoint> pts = List.of();
            Optional<BigDecimal> live = Optional.empty();
            if (line.type == AssetType.STOCK) {
                bars = yahooFinanceChartClient.fetchChart(line.symbol, "MAX", stockFrom).bars();
                log.info("Demo seed Yahoo {}: {} daily points (Finnhub candles not used on free tier)", line.symbol, bars.size());
                pauseBetweenVendorCalls();
                if (StringUtils.hasText(marketDataProperties.getStockApiKey())) {
                    live = finnhubStockClient.fetchUsdPrice(line.symbol);
                    if (live.isPresent()) {
                        log.info("Demo seed Finnhub quote {}: {}", line.symbol, live.get());
                    }
                    pauseBetweenVendorCalls();
                }
            } else if (line.type == AssetType.CRYPTO) {
                String cgId = marketDataProperties.getCoingeckoSymbolMap().get(line.symbol.toUpperCase());
                if (cgId != null) {
                    pts = coinGeckoClient.fetchUsdHistoryDaily(cgId, 90);
                    log.info("Demo seed CoinGecko {}: {} daily points", line.symbol, pts.size());
                    pauseBetweenVendorCalls();
                }
            }
            packs.add(new FetchPack(line, bars, pts, live));
        }

        transactionTemplate.executeWithoutResult(
                status -> {
                    User user =
                            userRepository
                                    .findByEmail(DEMO_USER_EMAIL)
                                    .orElseThrow(() -> new IllegalStateException("Demo user missing"));

                    Portfolio portfolio = new Portfolio();
                    portfolio.setUser(user);
                    portfolio.setName(DEMO_PORTFOLIO_NAME);
                    portfolio.setBaseCurrency("USD");
                    portfolio.setDescription("Demo holdings — prices from market APIs when configured.");
                    portfolio = portfolioRepository.save(portfolio);

                    for (FetchPack pack : packs) {
                        Line line = pack.line();
                        Asset asset =
                                assetRepository
                                        .findBySymbolIgnoreCase(line.symbol)
                                        .orElseGet(
                                                () -> {
                                                    Asset a = new Asset();
                                                    a.setSymbol(line.symbol);
                                                    a.setName(line.name);
                                                    a.setType(line.type);
                                                    a.setSourceProvider(SNAPSHOT_SOURCE);
                                                    return assetRepository.save(a);
                                                });

                        BigDecimal lastPx = resolveLastPrice(pack, line);
                        Holding h = new Holding();
                        h.setPortfolio(portfolio);
                        h.setAsset(asset);
                        h.setQuantity(line.qty);
                        h.setAverageCost(line.avgCost);
                        h.setCurrentPrice(lastPx);
                        h.setMarketValue(scale(line.qty.multiply(lastPx)));
                        holdingRepository.save(h);

                        persistSnapshots(asset, pack, line, now);
                    }
                });
    }

    private static void pauseBetweenVendorCalls() {
        try {
            Thread.sleep(400);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private BigDecimal resolveLastPrice(FetchPack pack, Line line) {
        Optional<BigDecimal> live = pack.liveStockQuote().filter(p -> p.compareTo(BigDecimal.ZERO) > 0);
        if (live.isPresent()) {
            return live.get();
        }
        if (!pack.stockBars().isEmpty()) {
            return pack.stockBars().get(pack.stockBars().size() - 1).close();
        }
        if (!pack.cryptoPts().isEmpty()) {
            return pack.cryptoPts().get(pack.cryptoPts().size() - 1).usd();
        }
        return line.price();
    }

    private void persistSnapshots(Asset asset, FetchPack pack, Line line, Instant now) {
        if (!pack.stockBars().isEmpty()) {
            for (FinnhubStockClient.OhlcBar bar : pack.stockBars()) {
                addSnap(asset, bar.close(), bar.timestamp(), "yahoo");
            }
            pack.liveStockQuote()
                    .filter(p -> p.compareTo(BigDecimal.ZERO) > 0)
                    .ifPresent(p -> addSnap(asset, p, now, "finnhub"));
            return;
        }
        if (!pack.cryptoPts().isEmpty()) {
            for (CoinGeckoClient.ChartPoint pt : pack.cryptoPts()) {
                addSnap(asset, pt.usd(), pt.timestamp(), "coingecko");
            }
            return;
        }
        if (line.type() == AssetType.STOCK || line.type() == AssetType.CRYPTO) {
            log.warn(
                    "Demo seed: no market history for {} — using synthetic snapshots (check API keys / rate limits).",
                    line.symbol());
            seedSyntheticSnapshots(asset, line.price(), now);
            return;
        }
        addSnap(asset, line.price(), now.minus(1, ChronoUnit.MINUTES), SNAPSHOT_SOURCE);
    }

    private void seedSyntheticSnapshots(Asset asset, BigDecimal current, Instant now) {
        addSnap(asset, scale(current.multiply(bd("0.88"))), now.minus(91, ChronoUnit.DAYS), SNAPSHOT_SOURCE);
        addSnap(asset, scale(current.multiply(bd("0.93"))), now.minus(31, ChronoUnit.DAYS), SNAPSHOT_SOURCE);
        addSnap(asset, scale(current.multiply(bd("0.96"))), now.minus(8, ChronoUnit.DAYS), SNAPSHOT_SOURCE);
        addSnap(asset, scale(current.multiply(bd("0.985"))), now.minus(2, ChronoUnit.DAYS), SNAPSHOT_SOURCE);
        addSnap(asset, scale(current.multiply(bd("0.97"))), now.minus(25, ChronoUnit.HOURS), SNAPSHOT_SOURCE);
        addSnap(asset, scale(current), now.minus(1, ChronoUnit.MINUTES), SNAPSHOT_SOURCE);
    }

    private void addSnap(Asset asset, BigDecimal price, Instant ts, String source) {
        PriceSnapshot s = new PriceSnapshot();
        s.setAsset(asset);
        s.setPrice(price);
        s.setTimestamp(ts);
        s.setSourceProvider(source);
        priceSnapshotRepository.save(s);
    }

    private static BigDecimal bd(String v) {
        return new BigDecimal(v);
    }

    private static BigDecimal scale(BigDecimal v) {
        return v.setScale(8, RoundingMode.HALF_UP);
    }

    private record Line(String symbol, String name, AssetType type, BigDecimal qty, BigDecimal avgCost, BigDecimal price) {}

    private record FetchPack(
            Line line,
            List<FinnhubStockClient.OhlcBar> stockBars,
            List<CoinGeckoClient.ChartPoint> cryptoPts,
            Optional<BigDecimal> liveStockQuote) {}
}

