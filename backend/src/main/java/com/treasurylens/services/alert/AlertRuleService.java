package com.treasurylens.services.alert;

import com.treasurylens.services.audit.AuditService;
import com.treasurylens.services.auth.AuthService;

import com.treasurylens.dtos.alert.AlertRuleResponse;
import com.treasurylens.dtos.alert.CreateAlertRuleRequest;
import com.treasurylens.dtos.alert.UpdateAlertRuleRequest;
import com.treasurylens.entities.alert.AlertRule;
import com.treasurylens.entities.user.User;
import com.treasurylens.repositories.alert.AlertEventRepository;
import com.treasurylens.repositories.alert.AlertRuleRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class AlertRuleService {

    private final AuthService authService;
    private final AlertRuleRepository alertRuleRepository;
    private final AlertEventRepository alertEventRepository;
    private final AuditService auditService;

    public AlertRuleService(
            AuthService authService,
            AlertRuleRepository alertRuleRepository,
            AlertEventRepository alertEventRepository,
            AuditService auditService) {
        this.authService = authService;
        this.alertRuleRepository = alertRuleRepository;
        this.alertEventRepository = alertEventRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<AlertRuleResponse> listRules() {
        User user = authService.requireCurrentUser();
        return alertRuleRepository.findByUserId(user.getId()).stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public AlertRuleResponse getRule(Long ruleId) {
        User user = authService.requireCurrentUser();
        AlertRule rule = requireOwnedRule(user.getId(), ruleId);
        return toResponse(rule);
    }

    @Transactional
    public AlertRuleResponse createRule(CreateAlertRuleRequest request) {
        User user = authService.requireCurrentUser();
        AlertRule r = new AlertRule();
        r.setUser(user);
        r.setRuleType(request.ruleType());
        r.setThresholdValue(request.thresholdValue().stripTrailingZeros());
        r.setSeverity(request.severity());
        r.setEnabled(request.enabled() != null ? request.enabled() : true);
        AlertRule saved = alertRuleRepository.save(r);
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("ruleType", saved.getRuleType().name());
        auditService.record(
                user, AuditService.ACTION_ALERT_RULE_CREATED, "AlertRule", String.valueOf(saved.getId()), meta);
        return toResponse(saved);
    }

    @Transactional
    public AlertRuleResponse updateRule(Long ruleId, UpdateAlertRuleRequest request) {
        User user = authService.requireCurrentUser();
        AlertRule r = requireOwnedRule(user.getId(), ruleId);
        if (request.ruleType() != null) {
            r.setRuleType(request.ruleType());
        }
        if (request.thresholdValue() != null) {
            r.setThresholdValue(request.thresholdValue().stripTrailingZeros());
        }
        if (request.severity() != null) {
            r.setSeverity(request.severity());
        }
        if (request.enabled() != null) {
            r.setEnabled(request.enabled());
        }
        AlertRule saved = alertRuleRepository.save(r);
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("ruleType", saved.getRuleType().name());
        auditService.record(
                user, AuditService.ACTION_ALERT_RULE_UPDATED, "AlertRule", String.valueOf(saved.getId()), meta);
        return toResponse(saved);
    }

    @Transactional
    public void deleteRule(Long ruleId) {
        User user = authService.requireCurrentUser();
        AlertRule r = requireOwnedRule(user.getId(), ruleId);
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("ruleType", r.getRuleType().name());
        auditService.record(user, AuditService.ACTION_ALERT_RULE_DELETED, "AlertRule", String.valueOf(r.getId()), meta);
        alertEventRepository.deleteByRule_Id(r.getId());
        alertRuleRepository.delete(r);
    }

    private AlertRule requireOwnedRule(Long userId, Long ruleId) {
        return alertRuleRepository
                .findById(ruleId)
                .filter(rule -> rule.getUser().getId().equals(userId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Alert rule not found"));
    }

    private AlertRuleResponse toResponse(AlertRule r) {
        return new AlertRuleResponse(
                r.getId(),
                r.getRuleType(),
                r.getThresholdValue(),
                r.getSeverity(),
                r.isEnabled(),
                r.getCreatedAt(),
                r.getUpdatedAt());
    }
}
