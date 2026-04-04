package com.treasurylens.config.marketdata;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;

@Configuration
public class MarketDataClientConfig {

    private static final String YAHOO_CHART_UA =
            "Mozilla/5.0 (compatible; TreasuryLens/1.0; +https://github.com/)";

    /**
     * Yahoo RSS rejects some generic clients (e.g. {@code Java/…} UAs return 404). Use a normal browser
     * product token; do not use {@code Chrome/…} alone — some edge nodes rate-limit that pattern heavily.
     */
    private static final String YAHOO_RSS_UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)"
                    + " Chrome/122.0.0.0 Safari/537.36 TreasuryLens/1.0";

    @Bean
    RestClient coinGeckoRestClient(MarketDataProperties properties) {
        return RestClient.builder().baseUrl(properties.getCoingeckoBaseUrl()).build();
    }

    @Bean
    RestClient finnhubRestClient(MarketDataProperties properties) {
        return RestClient.builder().baseUrl(properties.getFinnhubBaseUrl()).build();
    }

    /** Unofficial Yahoo Finance chart API — requires a browser-like User-Agent. */
    @Bean
    RestClient yahooFinanceRestClient() {
        return RestClient.builder()
                .baseUrl("https://query1.finance.yahoo.com")
                .defaultHeader("User-Agent", YAHOO_CHART_UA)
                .build();
    }

    /** Yahoo Finance RSS headline feeds — dedicated UA/Accept; RSS endpoint is stricter than chart API. */
    @Bean
    RestClient yahooFinanceRssRestClient() {
        return RestClient.builder()
                .baseUrl("https://feeds.finance.yahoo.com")
                .defaultHeader("User-Agent", YAHOO_RSS_UA)
                .defaultHeader("Accept", "application/rss+xml, application/xml, text/xml, */*")
                .defaultHeader("Accept-Language", "en-US,en;q=0.9")
                .build();
    }
}
