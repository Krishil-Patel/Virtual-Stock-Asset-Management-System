package com.treasurylens.dtos.league;

import java.math.BigDecimal;
import java.util.List;

public record LeaderboardRowResponse(
        int rank,
        Long userId,
        String fullName,
        String displayName,
        Long portfolioId,
        BigDecimal totalValue,
        BigDecimal returnPct,
        BigDecimal baselineValue,
        List<String> badges) {
}
