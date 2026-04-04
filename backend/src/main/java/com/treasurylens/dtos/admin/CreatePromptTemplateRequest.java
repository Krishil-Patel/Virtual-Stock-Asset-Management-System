package com.treasurylens.dtos.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreatePromptTemplateRequest(
        @NotBlank
                @Size(max = 128)
                @Pattern(regexp = "^[a-z0-9][a-z0-9-]{0,126}$", message = "Use lowercase letters, digits, hyphens")
                String templateKey,
        @NotBlank @Size(max = 255) String displayName,
        @NotBlank String body,
        Boolean active) {}
