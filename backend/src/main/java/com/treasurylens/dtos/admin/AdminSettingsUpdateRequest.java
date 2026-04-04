package com.treasurylens.dtos.admin;

import jakarta.validation.constraints.NotNull;

import java.util.Map;

public record AdminSettingsUpdateRequest(@NotNull Map<String, String> settings) {}
