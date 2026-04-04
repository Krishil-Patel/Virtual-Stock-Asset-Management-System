package com.treasurylens.dtos.admin;

import java.time.Instant;

public record PromptTemplateAdminResponse(
        Long id,
        String templateKey,
        String displayName,
        String body,
        boolean active,
        Instant createdAt,
        Instant updatedAt) {}
