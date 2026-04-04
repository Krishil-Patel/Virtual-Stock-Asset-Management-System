package com.treasurylens.dtos.league;

import jakarta.validation.constraints.Size;

public record UpdateLeagueMemberProfileRequest(@Size(max = 64) String displayName) {
}
