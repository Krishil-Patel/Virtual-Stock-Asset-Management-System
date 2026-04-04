package com.treasurylens.dtos.league;

import com.treasurylens.enums.league.LeagueStatus;

import java.math.BigDecimal;
import java.time.Instant;

public record LeagueResponse(
        Long id,
        String name,
        String description,
        String inviteCode,
        BigDecimal startingBalance,
        String baseCurrency,
        Instant startsAt,
        Instant endsAt,
        LeagueStatus status,
        Long createdByUserId,
        Instant createdAt,
        Instant updatedAt) {
}
