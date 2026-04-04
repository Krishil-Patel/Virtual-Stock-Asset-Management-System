package com.treasurylens.dtos.league;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;

public record CreateLeagueRequest(
        @NotBlank @Size(max = 255) String name,
        @Size(max = 2000) String description,
        @NotNull @Positive BigDecimal startingBalance,
        @NotBlank @Size(max = 8) String baseCurrency,
        Instant startsAt,
        Instant endsAt) {
}
