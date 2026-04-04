package com.treasurylens.dtos.alert;

import com.treasurylens.enums.alert.AlertRuleType;
import com.treasurylens.enums.alert.AlertSeverity;

import java.math.BigDecimal;
import java.time.Instant;

public record AlertRuleResponse(
        Long id,
        AlertRuleType ruleType,
        BigDecimal thresholdValue,
        AlertSeverity severity,
        boolean enabled,
        Instant createdAt,
        Instant updatedAt) {
}
