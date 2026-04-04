package com.treasurylens.services.marketdata;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

@Component
public class CoinGeckoClient {

    private static final Logger log = LoggerFactory.getLogger(CoinGeckoClient.class);

    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    public CoinGeckoClient(@Qualifier("coinGeckoRestClient") RestClient restClient, ObjectMapper objectMapper) {
        this.restClient = restClient;
        this.objectMapper = objectMapper;
    }

    /**
     * Batch USD prices for CoinGecko coin ids (e.g. bitcoin, ethereum).
     */
    public Map<String, BigDecimal> fetchUsdPrices(Set<String> coingeckoIds) {
        if (coingeckoIds == null || coingeckoIds.isEmpty()) {
            return Map.of();
        }
        String ids = String.join(",", coingeckoIds);
        try {
            String body =
                    restClient
                            .get()
                            .uri(
                                    uriBuilder ->
                                            uriBuilder
                                                    .path("/simple/price")
                                                    .queryParam("ids", ids)
                                                    .queryParam("vs_currencies", "usd")
                                                    .build())
                            .retrieve()
                            .body(String.class);
            if (body == null || body.isBlank()) {
                return Map.of();
            }
            JsonNode root = objectMapper.readTree(body);
            Map<String, BigDecimal> out = new HashMap<>();
            for (String id : coingeckoIds) {
                JsonNode usd = root.path(id).path("usd");
                if (usd.isMissingNode() || !usd.isNumber()) {
                    continue;
                }
                out.put(id, usd.decimalValue());
            }
            return out;
        } catch (RestClientException e) {
            log.warn("CoinGecko fetch failed for ids {}: {}", ids, e.getMessage());
            return Map.of();
        } catch (Exception e) {
            log.warn("CoinGecko parse failed: {}", e.getMessage());
            return Map.of();
        }
    }

    /**
     * Daily-ish USD history from CoinGecko market_chart (hourly samples collapsed to one value per UTC
     * calendar day — last sample that day). No API key on the public endpoint; subject to rate limits.
     */
    public List<ChartPoint> fetchUsdHistoryDaily(String coinGeckoId, int days) {
        if (coinGeckoId == null || coinGeckoId.isBlank()) {
            return List.of();
        }
        int d = Math.min(Math.max(days, 1), 365);
        String id = coinGeckoId.trim().toLowerCase();
        try {
            String body =
                    restClient
                            .get()
                            .uri(
                                    uriBuilder ->
                                            uriBuilder
                                                    .path("/coins/" + id + "/market_chart")
                                                    .queryParam("vs_currency", "usd")
                                                    .queryParam("days", d)
                                                    .build())
                            .retrieve()
                            .body(String.class);
            if (body == null || body.isBlank()) {
                return List.of();
            }
            JsonNode root = objectMapper.readTree(body);
            JsonNode prices = root.path("prices");
            if (!prices.isArray() || prices.isEmpty()) {
                return List.of();
            }
            ZoneOffset utc = ZoneOffset.UTC;
            TreeMap<LocalDate, ChartPoint> byDay = new TreeMap<>();
            for (JsonNode pair : prices) {
                if (!pair.isArray() || pair.size() < 2) {
                    continue;
                }
                long ms = pair.get(0).asLong();
                JsonNode p = pair.get(1);
                if (!p.isNumber()) {
                    continue;
                }
                Instant instant = Instant.ofEpochMilli(ms);
                LocalDate day = instant.atZone(utc).toLocalDate();
                byDay.put(day, new ChartPoint(instant, p.decimalValue()));
            }
            List<ChartPoint> out = new ArrayList<>(byDay.values());
            out.sort(Comparator.comparing(ChartPoint::timestamp));
            return out;
        } catch (RestClientException e) {
            log.warn("CoinGecko market_chart failed for {}: {}", id, e.getMessage());
            return List.of();
        } catch (Exception e) {
            log.warn("CoinGecko market_chart parse failed for {}: {}", id, e.getMessage());
            return List.of();
        }
    }

    public record ChartPoint(Instant timestamp, BigDecimal usd) {}
}

