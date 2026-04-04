package com.treasurylens.dtos.league;

import com.treasurylens.enums.league.LeagueMembershipRole;

import java.time.Instant;

public record LeagueMemberResponse(
        Long userId,
        String fullName,
        String displayName,
        LeagueMembershipRole role,
        Instant joinedAt,
        Long portfolioId) {
}
