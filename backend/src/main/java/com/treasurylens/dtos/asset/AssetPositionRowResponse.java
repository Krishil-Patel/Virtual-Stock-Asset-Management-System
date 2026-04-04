package com.treasurylens.dtos.asset;

import java.math.BigDecimal;

public record AssetPositionRowResponse(
        Long portfolioId, String portfolioName, BigDecimal quantity, BigDecimal averageCost, BigDecimal currentPrice, BigDecimal marketValue) {}
