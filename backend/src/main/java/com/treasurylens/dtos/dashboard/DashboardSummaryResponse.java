package com.treasurylens.dtos.dashboard;

import java.math.BigDecimal;

public record DashboardSummaryResponse(
        int portfolioCount,
        int holdingCount,
        long transactionsLast30Days,
        BigDecimal totalMarketValue,
        BigDecimal totalCostBasis,
        BigDecimal unrealizedPnl,
        BigDecimal change1dPct,
        BigDecimal change7dPct,
        BigDecimal change30dPct,
        /** Mark-to-market dollar move vs ~1 day ago (same holdings basis as dashboard history). */
        BigDecimal dailyPnlUsd,
        /** Dollar move vs ~7 days ago. */
        BigDecimal weeklyPnlUsd,
        /** Cash and cash-equivalent sleeve as % of total market value. */
        BigDecimal cashReservePct,
        BigDecimal cashReserveUsd,
        /** 0–100 concentration index (Herfindahl of asset weights; higher = more concentrated). */
        Integer concentrationRiskScore) {
}
