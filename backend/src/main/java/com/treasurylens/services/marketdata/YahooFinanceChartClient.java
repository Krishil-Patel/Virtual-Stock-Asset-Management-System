package com.treasurylens.services.marketdata;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.treasurylens.enums.asset.AssetType;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Locale;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

/**
 * Unofficial Yahoo Finance chart endpoint (no API key). Stocks (e.g. {@code AAPL}, {@code BRK.B} →
 * {@code BRK-B}) and crypto ({@code BTC} → {@code BTC-USD}, or {@code ETH-USD} as-is) use the same
 * {@code v8/finance/chart} API.
 */
@Component
public class YahooFinanceChartClient {

    private static final Logger log = LoggerFactory.getLogger(YahooFinanceChartClient.class);

    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    public YahooFinanceChartClient(
            @Qualifier("yahooFinanceRestClient") RestClient restClient, ObjectMapper objectMapper) {
        this.restClient = restClient;
        this.objectMapper = objectMapper;
    }

    /** Same as {@link #fetchChart(String, AssetType, String, Instant)} with {@link AssetType#STOCK}. */
    public YahooChartResult fetchChart(String symbol, String normalizedRange, Instant fromInclusive) {
        return fetchChart(symbol, AssetType.STOCK, normalizedRange, fromInclusive);
    }

    /**
     * Latest USD price from Yahoo chart meta (or last intraday close). No API key; used when Finnhub
     * is unavailable.
     */
    public Optional<BigDecimal> fetchRegularMarketPrice(String symbol, AssetType assetType) {
        YahooChartResult r = fetchChart(symbol, assetType, "1D", Instant.EPOCH);
        if (r.regularMarketPrice().isPresent()) {
            return r.regularMarketPrice();
        }
        List<FinnhubStockClient.OhlcBar> bars = r.bars();
        if (bars.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(bars.get(bars.size() - 1).close());
    }

    /**
     * OHLC closes from Yahoo chart. Stocks: hyphens for share classes (e.g. {@code BRK-B}). Crypto:
     * {@code BASE-USD} when the stored symbol is just the base (e.g. {@code BTC}).
     */
    public YahooChartResult fetchChart(
            String symbol, AssetType assetType, String normalizedRange, Instant fromInclusive) {
        if (!StringUtils.hasText(symbol)) {
            return YahooChartResult.empty();
        }
        String ySym = toYahooSymbol(symbol.trim(), assetType);
        String[] ir = yahooIntervalAndRange(normalizedRange);
        String interval = ir[0];
        String yRange = ir[1];
        try {
            String body =
                    restClient
                            .get()
                            .uri(
                                    uriBuilder ->
                                            uriBuilder
                                                    .path("/v8/finance/chart/{sym}")
                                                    .queryParam("interval", interval)
                                                    .queryParam("range", yRange)
                                                    .build(ySym))
                            .retrieve()
                            .body(String.class);
            if (body == null || body.isBlank()) {
                return YahooChartResult.empty();
            }
            JsonNode root = objectMapper.readTree(body);
            JsonNode chartErr = root.path("chart").path("error");
            if (!chartErr.isMissingNode() && chartErr.isObject()) {
                log.debug("Yahoo chart error for {}: {}", ySym, chartErr);
                return YahooChartResult.empty();
            }
            JsonNode resultArr = root.path("chart").path("result");
            if (!resultArr.isArray() || resultArr.isEmpty()) {
                return YahooChartResult.empty();
            }
            JsonNode first = resultArr.get(0);
            Optional<BigDecimal> metaPx = Optional.empty();
            JsonNode meta = first.path("meta");
            JsonNode rmp = meta.path("regularMarketPrice");
            if (rmp.isNumber() && rmp.decimalValue().compareTo(BigDecimal.ZERO) > 0) {
                metaPx = Optional.of(rmp.decimalValue());
            }
            JsonNode tArr = first.path("timestamp");
            JsonNode quote0 = first.path("indicators").path("quote").get(0);
            if (quote0 == null || !quote0.isObject()) {
                return new YahooChartResult(List.of(), metaPx);
            }
            JsonNode cArr = quote0.path("close");
            if (!tArr.isArray() || !cArr.isArray() || tArr.size() != cArr.size()) {
                return new YahooChartResult(List.of(), metaPx);
            }
            String rNorm = normalizedRange == null ? "" : normalizedRange.trim().toUpperCase(Locale.ROOT);
            // Yahoo range=1d already returns the current session's intraday bars; our old 24h "from" filter
            // mixed in the prior session. Do not clip by fromInclusive for 1D.
            boolean filterByFrom = !"1D".equals(rNorm);
            long fromSec = fromInclusive.getEpochSecond();
            List<FinnhubStockClient.OhlcBar> out = new ArrayList<>();
            for (int i = 0; i < tArr.size(); i++) {
                JsonNode ts = tArr.get(i);
                JsonNode cl = cArr.get(i);
                if (!ts.isNumber() || cl.isNull() || !cl.isNumber()) {
                    continue;
                }
                long sec = ts.asLong();
                if (filterByFrom && sec < fromSec) {
                    continue;
                }
                BigDecimal close = cl.decimalValue();
                if (close.compareTo(BigDecimal.ZERO) <= 0) {
                    continue;
                }
                out.add(new FinnhubStockClient.OhlcBar(Instant.ofEpochSecond(sec), close));
            }
            Collections.sort(out, (a, b) -> a.timestamp().compareTo(b.timestamp()));
            return new YahooChartResult(out, metaPx);
        } catch (RestClientException e) {
            log.warn("Yahoo chart failed for {}: {}", ySym, e.getMessage());
            return YahooChartResult.empty();
        } catch (Exception e) {
            log.warn("Yahoo chart parse failed for {}: {}", ySym, e.getMessage());
            return YahooChartResult.empty();
        }
    }

    /** Maps app symbols to Yahoo tickers (RSS, chart, etc.). */
    public static String toYahooSymbol(String symbol, AssetType assetType) {
        String s = symbol.trim().toUpperCase(Locale.ROOT);
        if (assetType == AssetType.CRYPTO) {
            if (s.contains("-")) {
                return s.replace('.', '-');
            }
            return s + "-USD";
        }
        if (s.contains(".")) {
            return s.replace('.', '-');
        }
        return s;
    }

    /** interval, range query params for Yahoo v8 chart. */
    static String[] yahooIntervalAndRange(String normalizedRange) {
        String r = normalizedRange == null ? "30D" : normalizedRange.trim().toUpperCase();
        return switch (r) {
            case "1D" -> new String[] {"5m", "1d"};
            case "7D" -> new String[] {"1d", "5d"};
            case "30D" -> new String[] {"1d", "1mo"};
            case "90D" -> new String[] {"1d", "3mo"};
            case "1Y" -> new String[] {"1d", "1y"};
            case "MAX" -> new String[] {"1d", "max"};
            default -> new String[] {"1d", "1mo"};
        };
    }

    public record YahooChartResult(List<FinnhubStockClient.OhlcBar> bars, Optional<BigDecimal> regularMarketPrice) {
        static YahooChartResult empty() {
            return new YahooChartResult(List.of(), Optional.empty());
        }
    }
}
