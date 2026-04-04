package com.treasurylens.dtos.league;

import jakarta.validation.constraints.Size;

import java.time.Instant;

public record UpdateLeagueRequest(
        @Size(max = 255) String name, @Size(max = 2000) String description, Instant endsAt) {
}
