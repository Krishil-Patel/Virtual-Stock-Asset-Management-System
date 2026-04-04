package com.treasurylens.dtos.account;

import com.treasurylens.dtos.user.UserPreferencesResponse;
import com.treasurylens.dtos.user.UserResponse;

public record AccountSettingsResponse(UserResponse profile, UserPreferencesResponse preferences) {}
