package com.treasurylens.dtos.market;

import com.treasurylens.enums.asset.AssetType;

import java.math.BigDecimal;
import java.time.Instant;

public record MarketQuoteResponse(BigDecimal priceUsd, String symbol, AssetType assetType, Instant fetchedAt) {}
