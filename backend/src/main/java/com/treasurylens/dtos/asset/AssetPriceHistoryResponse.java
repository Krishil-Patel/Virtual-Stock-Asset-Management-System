package com.treasurylens.dtos.asset;

import java.util.List;

public record AssetPriceHistoryResponse(String range, List<AssetPricePointResponse> points) {}
