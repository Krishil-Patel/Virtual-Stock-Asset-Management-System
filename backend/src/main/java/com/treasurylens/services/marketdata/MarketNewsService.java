package com.treasurylens.services.marketdata;

import com.treasurylens.dtos.market.MarketNewsItemResponse;
import com.treasurylens.enums.asset.AssetType;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class MarketNewsService {

    /** Holding-specific RSS fetches (plus one broad-market feed always merged first). */
    private static final int MAX_SYMBOLS = 5;

    private static final int ITEMS_PER_FEED = 5;

    private final YahooFinanceNewsRssClient yahooFinanceNewsRssClient;

    public MarketNewsService(YahooFinanceNewsRssClient yahooFinanceNewsRssClient) {
        this.yahooFinanceNewsRssClient = yahooFinanceNewsRssClient;
    }

    /**
     * Top headlines from Yahoo Finance RSS: first tries portfolio-related tickers, then broad market
     * ({@code ^GSPC}, {@code SPY}).
     */
    public List<MarketNewsItemResponse> topNews(List<String> symbols, List<AssetType> assetTypes, int limit) {
        int cap = Math.min(Math.max(limit, 1), 10);
        List<MarketNewsItemResponse> raw = new ArrayList<>();

        // Always merge a broad U.S. index feed so headlines still load when holding-specific feeds fail
        // (invalid tickers, empty channels, or transient Yahoo errors).
        raw.addAll(fallbackHeadlines("^GSPC"));

        List<String> symList = symbols == null ? List.of() : symbols;
        List<AssetType> typeList = assetTypes == null ? List.of() : assetTypes;

        Set<String> seenYahoo = new LinkedHashSet<>();
        seenYahoo.add("^GSPC");
        int n = Math.min(symList.size(), MAX_SYMBOLS);
        for (int i = 0; i < n; i++) {
            String sym = symList.get(i);
            if (!StringUtils.hasText(sym)) {
                continue;
            }
            AssetType t = i < typeList.size() ? typeList.get(i) : AssetType.STOCK;
            if (t == AssetType.CASH) {
                continue;
            }
            String yahoo = YahooFinanceChartClient.toYahooSymbol(sym.trim(), t);
            if (!seenYahoo.add(yahoo)) {
                continue;
            }
            for (YahooFinanceNewsRssClient.ParsedItem item :
                    yahooFinanceNewsRssClient.fetchHeadlines(yahoo, ITEMS_PER_FEED)) {
                raw.add(
                        new MarketNewsItemResponse(
                                YahooFinanceNewsRssClient.plainTitle(item.title()),
                                item.url(),
                                item.publishedAt(),
                                yahoo,
                                "Yahoo Finance"));
            }
        }

        if (raw.isEmpty()) {
            raw.addAll(fallbackHeadlines("SPY"));
        }

        return dedupeSortLimit(raw, cap);
    }

    private List<MarketNewsItemResponse> fallbackHeadlines(String yahooSymbol) {
        List<MarketNewsItemResponse> out = new ArrayList<>();
        for (YahooFinanceNewsRssClient.ParsedItem item :
                yahooFinanceNewsRssClient.fetchHeadlines(yahooSymbol, ITEMS_PER_FEED)) {
            out.add(
                    new MarketNewsItemResponse(
                            YahooFinanceNewsRssClient.plainTitle(item.title()),
                            item.url(),
                            item.publishedAt(),
                            yahooSymbol,
                            "Yahoo Finance"));
        }
        return out;
    }

    private static List<MarketNewsItemResponse> dedupeSortLimit(
            List<MarketNewsItemResponse> in, int limit) {
        Map<String, MarketNewsItemResponse> byUrl = new LinkedHashMap<>();
        for (MarketNewsItemResponse r : in) {
            if (!StringUtils.hasText(r.url())) {
                continue;
            }
            String key = r.url().trim().toLowerCase(Locale.ROOT);
            byUrl.putIfAbsent(key, r);
        }
        return byUrl.values().stream()
                .sorted(
                        Comparator.comparing(
                                MarketNewsItemResponse::publishedAt,
                                Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(limit)
                .toList();
    }
}
