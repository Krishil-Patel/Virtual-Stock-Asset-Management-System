package com.treasurylens.dtos.league;

import com.treasurylens.enums.league.LeagueActivityType;

import java.math.BigDecimal;
import java.time.Instant;

public record LeagueActivityResponse(
        Long id,
        Long leagueId,
        Long actorUserId,
        String actorDisplayName,
        LeagueActivityType eventType,
        String symbol,
        BigDecimal quantity,
        BigDecimal totalAmount,
        Instant createdAt) {
}
