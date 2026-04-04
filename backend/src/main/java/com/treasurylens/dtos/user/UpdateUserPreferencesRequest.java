package com.treasurylens.dtos.user;

import jakarta.validation.constraints.Size;

/**
 * PATCH body: only non-null fields are applied.
 */
public record UpdateUserPreferencesRequest(
        @Size(max = 64) String timezone,
        @Size(max = 8) String displayCurrency,
        Boolean emailNotificationsEnabled,
        Boolean pushNotificationsEnabled,
        Boolean alertDigestEnabled) {}
