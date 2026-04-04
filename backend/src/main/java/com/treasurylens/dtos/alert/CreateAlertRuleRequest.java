package com.treasurylens.dtos.alert;

import com.treasurylens.enums.alert.AlertRuleType;
import com.treasurylens.enums.alert.AlertSeverity;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record CreateAlertRuleRequest(
        @NotNull AlertRuleType ruleType,
        @NotNull BigDecimal thresholdValue,
        @NotNull AlertSeverity severity,
        Boolean enabled) {
}
