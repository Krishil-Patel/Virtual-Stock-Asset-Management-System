package com.treasurylens.dtos.league;

import com.treasurylens.enums.league.LeagueStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record LeagueDetailResponse(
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
        Long myPortfolioId,
        boolean tradingOpen,
        Instant createdAt,
        Instant updatedAt,
        List<LeagueMemberResponse> members) {
}
