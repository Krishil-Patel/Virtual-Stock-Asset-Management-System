package com.treasurylens.dtos.alert;

import com.treasurylens.enums.alert.AlertRuleType;
import com.treasurylens.enums.alert.AlertSeverity;

import java.math.BigDecimal;

public record UpdateAlertRuleRequest(
        AlertRuleType ruleType,
        BigDecimal thresholdValue,
        AlertSeverity severity,
        Boolean enabled) {
}
