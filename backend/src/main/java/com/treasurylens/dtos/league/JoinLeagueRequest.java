package com.treasurylens.dtos.league;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record JoinLeagueRequest(@NotBlank @Size(max = 32) String inviteCode) {
}
