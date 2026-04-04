package com.treasurylens.dtos.market;

import java.time.Instant;

public record MarketNewsItemResponse(
        String title,
        String url,
        Instant publishedAt,
        /** Yahoo ticker used for this headline (e.g. AAPL, BTC-USD), or null for broad market. */
        String relatedSymbol,
        String source) {}
