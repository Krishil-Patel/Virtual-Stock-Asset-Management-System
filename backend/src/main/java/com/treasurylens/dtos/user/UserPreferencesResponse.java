package com.treasurylens.dtos.user;

public record UserPreferencesResponse(
        String timezone,
        String displayCurrency,
        boolean emailNotificationsEnabled,
        boolean pushNotificationsEnabled,
        boolean alertDigestEnabled) {}
