package com.treasurylens.dtos.alert;

import com.treasurylens.enums.alert.AlertEventStatus;
import com.treasurylens.enums.alert.AlertRuleType;
import com.treasurylens.enums.alert.AlertSeverity;

import java.time.Instant;

public record AlertEventResponse(
        Long id,
        Long ruleId,
        Long portfolioId,
        Long assetId,
        String assetSymbol,
        AlertSeverity severity,
        String title,
        String description,
        AlertEventStatus status,
        Instant triggeredAt,
        String aiExplanationText,
        AlertRuleType ruleType) {
}
