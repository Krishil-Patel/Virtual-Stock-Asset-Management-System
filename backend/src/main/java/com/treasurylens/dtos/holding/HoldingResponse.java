package com.treasurylens.dtos.holding;

import com.treasurylens.enums.asset.AssetType;

import java.math.BigDecimal;
import java.time.Instant;

public record HoldingResponse(
        Long id,
        Long portfolioId,
        Long assetId,
        String symbol,
        String assetName,
        AssetType assetType,
        BigDecimal quantity,
        BigDecimal averageCost,
        BigDecimal currentPrice,
        BigDecimal marketValue,
        Instant createdAt,
        Instant updatedAt
) {
}
