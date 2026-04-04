package com.treasurylens.dtos.dashboard;

import java.math.BigDecimal;
import java.util.List;

public record DashboardTopMoversResponse(List<MoverRow> topGainers, List<MoverRow> topLosers) {

    public record MoverRow(
            String symbol,
            String assetName,
            BigDecimal change24hPct,
            BigDecimal marketValue,
            String assetType) {}
}
