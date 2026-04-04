package com.treasurylens.dtos.admin;

import java.time.Instant;

public record AuditEventAdminResponse(
        Long id,
        Long userId,
        String userEmail,
        String action,
        String entityType,
        String entityId,
        String metadata,
        Instant createdAt) {}
