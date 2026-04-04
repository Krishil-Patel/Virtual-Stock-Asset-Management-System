package com.treasurylens.dtos.portfolio;

import java.time.Instant;

public record PortfolioResponse(
        Long id,
        Long userId,
        String name,
        String baseCurrency,
        String description,
        Long leagueId,
        Instant createdAt,
        Instant updatedAt
) {
}
