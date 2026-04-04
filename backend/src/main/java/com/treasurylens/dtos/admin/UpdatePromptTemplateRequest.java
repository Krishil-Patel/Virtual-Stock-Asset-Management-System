package com.treasurylens.dtos.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record UpdatePromptTemplateRequest(
        @NotBlank String displayName, @NotNull String body, boolean active) {}
