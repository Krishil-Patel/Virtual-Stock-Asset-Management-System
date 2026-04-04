package com.treasurylens.dtos.asset;

import com.treasurylens.enums.asset.AssetType;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record AssetOverviewResponse(
        Long assetId,
        String symbol,
        String name,
        AssetType type,
        BigDecimal lastPrice,
        Instant lastPriceAt,
        BigDecimal change24hPct,
        BigDecimal totalQuantity,
        BigDecimal weightedAverageCost,
        BigDecimal totalMarketValue,
        BigDecimal unrealizedPnl,
        BigDecimal pctOfUserBook,
        List<AssetPositionRowResponse> positions) {}
