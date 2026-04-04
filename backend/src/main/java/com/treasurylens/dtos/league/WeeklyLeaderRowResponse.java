package com.treasurylens.dtos.league;

import java.math.BigDecimal;

public record WeeklyLeaderRowResponse(
        int rank,
        Long userId,
        String displayName,
        Long portfolioId,
        BigDecimal weekReturnPct,
        BigDecimal portfolioValueNow) {
}
