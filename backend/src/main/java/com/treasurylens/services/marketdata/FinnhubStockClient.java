package com.treasurylens.services.marketdata;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.treasurylens.config.marketdata.MarketDataProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

@Component
public class FinnhubStockClient {

    private static final Logger log = LoggerFactory.getLogger(FinnhubStockClient.class);

    private final RestClient restClient;
    private final MarketDataProperties properties;
    private final ObjectMapper objectMapper;

    public FinnhubStockClient(
            @Qualifier("finnhubRestClient") RestClient restClient,
            MarketDataProperties properties,
            ObjectMapper objectMapper) {
        this.restClient = restClient;
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    /** Current US market price for a stock ticker (e.g. AAPL). */
    public Optional<BigDecimal> fetchUsdPrice(String symbol) {
        if (!StringUtils.hasText(properties.getStockApiKey())) {
            log.debug("STOCK_API_KEY not set; skipping Finnhub quote for {}", symbol);
            return Optional.empty();
        }
        String sym = symbol.trim().toUpperCase();
        try {
            String body =
                    restClient
                            .get()
                            .uri(
                                    uriBuilder ->
                                            uriBuilder
                                                    .path("/quote")
                                                    .queryParam("symbol", sym)
                                                    .queryParam("token", properties.getStockApiKey().trim())
                                                    .build())
                            .retrieve()
                            .body(String.class);
            if (body == null || body.isBlank()) {
                return Optional.empty();
            }
            JsonNode root = objectMapper.readTree(body);
            // Finnhub: "c" = last trade / current; often 0 when halted or no prints — use "pc" (previous close).
            BigDecimal price = positiveDecimal(root.get("c"));
            if (price == null) {
                price = positiveDecimal(root.get("pc"));
            }
            if (price == null) {
                return Optional.empty();
            }
            return Optional.of(price);
        } catch (RestClientException e) {
            log.warn("Finnhub fetch failed for {}: {}", sym, e.getMessage());
            return Optional.empty();
        } catch (Exception e) {
            log.warn("Finnhub parse failed for {}: {}", sym, e.getMessage());
            return Optional.empty();
        }
    }

    /**
     * Daily candles (close) for US symbols. Requires {@code STOCK_API_KEY}. Empty if the API key is
     * missing, Finnhub returns non-ok status, or the request fails.
     *
     * @see <a href="https://finnhub.io/docs/api/stock-candles">Finnhub stock candles</a>
     */
    public List<OhlcBar> fetchDailyCloses(String symbol, Instant fromInclusive, Instant toInclusive) {
        return fetchCandles(symbol, "D", fromInclusive, toInclusive);
    }

    /**
     * OHLC closes for {@code resolution} ({@code 1}, {@code 5}, {@code 15}, {@code 30}, {@code 60},
     * {@code D}, {@code W}, {@code M} per Finnhub). Free tier: intraday history is limited (see vendor
     * docs); daily is used for multi-day charts.
     *
     * @see <a href="https://finnhub.io/docs/api/stock-candles">Finnhub stock candles</a>
     */
    public List<OhlcBar> fetchCandles(
            String symbol, String resolution, Instant fromInclusive, Instant toInclusive) {
        if (!StringUtils.hasText(properties.getStockApiKey())) {
            log.debug("STOCK_API_KEY not set; skipping Finnhub candles for {}", symbol);
            return List.of();
        }
        String sym = symbol.trim().toUpperCase();
        String res = resolution == null || resolution.isBlank() ? "D" : resolution.trim();
        long from = fromInclusive.getEpochSecond();
        long to = toInclusive.getEpochSecond();
        if (to <= from) {
            return List.of();
        }
        try {
            String body =
                    restClient
                            .get()
                            .uri(
                                    uriBuilder ->
                                            uriBuilder
                                                    .path("/stock/candle")
                                                    .queryParam("symbol", sym)
                                                    .queryParam("resolution", res)
                                                    .queryParam("from", from)
                                                    .queryParam("to", to)
                                                    .queryParam("token", properties.getStockApiKey().trim())
                                                    .build())
                            .retrieve()
                            .body(String.class);
            if (body == null || body.isBlank()) {
                return List.of();
            }
            JsonNode root = objectMapper.readTree(body);
            if (root.hasNonNull("error")) {
                log.warn(
                        "Finnhub candles not permitted for {} (free tier often has /quote but not /stock/candle): {}",
                        sym,
                        root.get("error").asText());
                return List.of();
            }
            if (!"ok".equalsIgnoreCase(root.path("s").asText())) {
                log.debug("Finnhub candles not ok for {}: {}", sym, root.path("s").asText());
                return List.of();
            }
            JsonNode tArr = root.path("t");
            JsonNode cArr = root.path("c");
            if (!tArr.isArray() || !cArr.isArray() || tArr.size() != cArr.size()) {
                return List.of();
            }
            List<OhlcBar> out = new ArrayList<>(tArr.size());
            for (int i = 0; i < tArr.size(); i++) {
                JsonNode ts = tArr.get(i);
                JsonNode cl = cArr.get(i);
                if (!ts.isNumber() || !cl.isNumber()) {
                    continue;
                }
                BigDecimal close = cl.decimalValue();
                if (close.compareTo(BigDecimal.ZERO) <= 0) {
                    continue;
                }
                out.add(new OhlcBar(Instant.ofEpochSecond(ts.asLong()), close));
            }
            Collections.sort(out, (a, b) -> a.timestamp().compareTo(b.timestamp()));
            return out;
        } catch (RestClientResponseException e) {
            if (e.getStatusCode().value() == 403) {
                log.debug(
                        "Finnhub /stock/candle not available for {} (expected on free tier): {}",
                        sym,
                        e.getStatusText());
            } else {
                log.warn(
                        "Finnhub candles HTTP {} for {}: {}",
                        e.getStatusCode().value(),
                        sym,
                        e.getMessage());
            }
            return List.of();
        } catch (RestClientException e) {
            log.warn("Finnhub candles failed for {}: {}", sym, e.getMessage());
            return List.of();
        } catch (Exception e) {
            log.warn("Finnhub candles parse failed for {}: {}", sym, e.getMessage());
            return List.of();
        }
    }

    /**
     * Chart bars for a normalized UI range, then anchored to the same {@link #fetchUsdPrice(String)}
     * used for live quotes so the last point matches the current price. Daily series drops the
     * incomplete UTC-day candle before appending the live quote.
     *
     * @param fromInclusive same window start as {@code AssetService#historyFrom} for the range key
     */
    public List<OhlcBar> fetchChartBarsWithLiveAnchor(
            String symbol, String normalizedRange, Instant fromInclusive, Instant now) {
        String res = stockChartResolution(normalizedRange);
        List<OhlcBar> bars = fetchCandles(symbol, res, fromInclusive, now);
        Optional<BigDecimal> live = fetchUsdPrice(symbol);
        return anchorStockBarsToLiveQuote(bars, res, live, now);
    }

    /** Finnhub resolution for the dashboard range key (free tier: 5m for 1D, daily otherwise). */
    public static String stockChartResolution(String normalizedRange) {
        if (normalizedRange == null || normalizedRange.isBlank()) {
            return "D";
        }
        return switch (normalizedRange.trim().toUpperCase()) {
            case "1D" -> "5";
            default -> "D";
        };
    }

    /**
     * Aligns candle closes with the live quote endpoint: removes today's daily bar (UTC) when using
     * {@code D}, and appends {@code (now, live)}. For intraday (e.g. 5m), updates or appends the
     * current bucket so the series ends at the same price as {@code /quote}.
     */
    public static List<OhlcBar> anchorStockBarsToLiveQuote(
            List<OhlcBar> bars, String resolution, Optional<BigDecimal> liveQuote, Instant now) {
        String res = resolution == null ? "D" : resolution.trim();
        if (liveQuote.isEmpty() || liveQuote.get().compareTo(BigDecimal.ZERO) <= 0) {
            if ("5".equals(res) && bars.size() == 1) {
                OhlcBar only = bars.get(0);
                return List.of(
                        new OhlcBar(only.timestamp().minus(5, ChronoUnit.MINUTES), only.close()),
                        only);
            }
            return bars;
        }
        BigDecimal q = liveQuote.get();
        ZoneOffset utc = ZoneOffset.UTC;
        LocalDate today = LocalDate.ofInstant(now, utc);

        if ("D".equals(res)) {
            if (bars.isEmpty()) {
                return List.of();
            }
            List<OhlcBar> trimmed = new ArrayList<>(bars.size());
            for (OhlcBar b : bars) {
                if (!LocalDate.ofInstant(b.timestamp(), utc).equals(today)) {
                    trimmed.add(b);
                }
            }
            if (trimmed.isEmpty()) {
                return List.of(new OhlcBar(now, q));
            }
            trimmed.add(new OhlcBar(now, q));
            return trimmed;
        }

        if (bars.isEmpty()) {
            return List.of();
        }
        List<OhlcBar> out = new ArrayList<>(bars);
        long bucketSec = "5".equals(res) ? 300L : 60L;
        OhlcBar last = out.get(out.size() - 1);
        long lastBucket = last.timestamp().getEpochSecond() / bucketSec;
        long nowBucket = now.getEpochSecond() / bucketSec;
        if (lastBucket == nowBucket) {
            out.set(out.size() - 1, new OhlcBar(now, q));
        } else {
            out.add(new OhlcBar(now, q));
        }
        // Line charts need at least two distinct x values; a single 5m bucket shows as a dot otherwise.
        if ("5".equals(res) && out.size() == 1) {
            OhlcBar only = out.get(0);
            out.add(0, new OhlcBar(only.timestamp().minus(5, ChronoUnit.MINUTES), only.close()));
        }
        return out;
    }

    public record OhlcBar(Instant timestamp, BigDecimal close) {}

    private static BigDecimal positiveDecimal(JsonNode n) {
        if (n == null || !n.isNumber()) {
            return null;
        }
        BigDecimal v = n.decimalValue();
        return v.compareTo(BigDecimal.ZERO) > 0 ? v : null;
    }
}

