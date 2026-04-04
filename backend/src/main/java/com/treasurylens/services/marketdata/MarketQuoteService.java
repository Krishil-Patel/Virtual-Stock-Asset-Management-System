package com.treasurylens.services.marketdata;

import com.treasurylens.dtos.market.MarketQuoteResponse;
import com.treasurylens.entities.asset.Asset;
import com.treasurylens.enums.asset.AssetType;
import com.treasurylens.services.auth.AuthService;
import org.springframework.util.StringUtils;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Service
public class MarketQuoteService {

    private final AuthService authService;
    private final FinnhubStockClient finnhubStockClient;
    private final YahooFinanceChartClient yahooFinanceChartClient;
    private final CoinGeckoClient coinGeckoClient;
    private final CoinGeckoIdResolver coinGeckoIdResolver;

    public MarketQuoteService(
            AuthService authService,
            FinnhubStockClient finnhubStockClient,
            YahooFinanceChartClient yahooFinanceChartClient,
            CoinGeckoClient coinGeckoClient,
            CoinGeckoIdResolver coinGeckoIdResolver) {
        this.authService = authService;
        this.finnhubStockClient = finnhubStockClient;
        this.yahooFinanceChartClient = yahooFinanceChartClient;
        this.coinGeckoClient = coinGeckoClient;
        this.coinGeckoIdResolver = coinGeckoIdResolver;
    }

    /** Live USD quote for preview; requires an authenticated user. */
    public MarketQuoteResponse quote(String symbol, AssetType assetType) {
        authService.requireCurrentUser();
        if (symbol == null || symbol.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "symbol is required");
        }
        if (assetType != AssetType.STOCK && assetType != AssetType.CRYPTO) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "assetType must be STOCK or CRYPTO");
        }
        Asset probe = new Asset();
        probe.setSymbol(symbol.trim());
        probe.setType(assetType);
        BigDecimal px = requireUsdPrice(probe);
        return new MarketQuoteResponse(px, symbol.trim().toUpperCase(), assetType, Instant.now());
    }

    /**
     * Resolves a live USD price for the given asset (Finnhub for stocks, CoinGecko for crypto). Used
     * when recording BUY/SELL so the client cannot set an arbitrary fill price.
     */
    public BigDecimal requireUsdPrice(Asset asset) {
        if (asset.getType() == AssetType.STOCK) {
            String sym = asset.getSymbol();
            Optional<BigDecimal> px = finnhubStockClient.fetchUsdPrice(sym);
            if (px.isEmpty() && StringUtils.hasText(sym)) {
                px = yahooFinanceChartClient.fetchRegularMarketPrice(sym, AssetType.STOCK);
            }
            return px.orElseThrow(
                    () ->
                            new ResponseStatusException(
                                    HttpStatus.BAD_REQUEST,
                                    "No live market quote for stock "
                                            + sym
                                            + ". Verify the ticker (Finnhub with STOCK_API_KEY, or Yahoo fallback)."));
        }
        if (asset.getType() == AssetType.CRYPTO) {
            Optional<String> cgId = coinGeckoIdResolver.resolveCoinGeckoId(asset);
            if (cgId.isPresent()) {
                Map<String, BigDecimal> prices = coinGeckoClient.fetchUsdPrices(Set.of(cgId.get()));
                BigDecimal p = prices.get(cgId.get());
                if (p != null && p.compareTo(BigDecimal.ZERO) > 0) {
                    return p;
                }
            }
            Optional<BigDecimal> yahoo =
                    yahooFinanceChartClient.fetchRegularMarketPrice(asset.getSymbol(), AssetType.CRYPTO);
            return yahoo.orElseThrow(
                    () ->
                            new ResponseStatusException(
                                    HttpStatus.BAD_REQUEST,
                                    "No live USD quote for "
                                            + asset.getSymbol()
                                            + ". Map it in app.marketdata.coingecko-symbol-map or use a Yahoo-recognized symbol (e.g. BTC)."));
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Market pricing applies only to STOCK or CRYPTO");
    }
}
