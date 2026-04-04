package com.treasurylens.dtos.asset;

import java.math.BigDecimal;
import java.time.Instant;

public record AssetPricePointResponse(Instant timestamp, BigDecimal priceUsd) {}
