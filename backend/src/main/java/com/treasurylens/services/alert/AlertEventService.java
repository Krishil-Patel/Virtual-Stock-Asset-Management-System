package com.treasurylens.services.alert;

import com.treasurylens.services.ai.AiService;
import com.treasurylens.services.audit.AuditService;
import com.treasurylens.services.auth.AuthService;

import com.treasurylens.dtos.alert.AlertEventResponse;
import com.treasurylens.dtos.alert.AlertExplainResponse;
import com.treasurylens.entities.alert.AlertEvent;
import com.treasurylens.entities.user.User;
import com.treasurylens.enums.alert.AlertEventStatus;
import com.treasurylens.enums.alert.AlertRuleType;
import com.treasurylens.enums.alert.AlertSeverity;
import com.treasurylens.repositories.alert.AlertEventRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class AlertEventService {

    public static final String DISCLAIMER = "Generated summary; verify before financial action.";

    private static final String STUB_EXPLANATION =
            "AI-powered explanations will be available once the Gemini integration is enabled. "
                    + "This alert was raised from your rule thresholds and recent portfolio data.";

    private final AuthService authService;
    private final AlertEventRepository alertEventRepository;
    private final AiService aiService;
    private final AuditService auditService;

    public AlertEventService(
            AuthService authService,
            AlertEventRepository alertEventRepository,
            AiService aiService,
            AuditService auditService) {
        this.authService = authService;
        this.alertEventRepository = alertEventRepository;
        this.aiService = aiService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public Page<AlertEventResponse> listEvents(
            AlertEventStatus status, AlertSeverity severity, AlertRuleType ruleType, Pageable pageable) {
        User user = authService.requireCurrentUser();
        return alertEventRepository
                .searchWithFilters(user.getId(), status, severity, ruleType, pageable)
                .map(this::toResponse);
    }

    @Transactional(readOnly = true)
    public AlertEventResponse getEvent(Long alertId) {
        User user = authService.requireCurrentUser();
        AlertEvent e =
                alertEventRepository
                        .findByIdAndUser_Id(alertId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Alert not found"));
        return toResponse(e);
    }

    @Transactional
    public void acknowledge(Long alertId) {
        User user = authService.requireCurrentUser();
        AlertEvent e =
                alertEventRepository
                        .findByIdAndUser_Id(alertId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Alert not found"));
        e.setStatus(AlertEventStatus.ACKNOWLEDGED);
        alertEventRepository.save(e);
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("title", e.getTitle());
        auditService.record(user, AuditService.ACTION_ALERT_ACKNOWLEDGED, "AlertEvent", String.valueOf(e.getId()), meta);
    }

    @Transactional
    public AlertExplainResponse explain(Long alertId) {
        User user = authService.requireCurrentUser();
        if (aiService.isEnabled()) {
            return aiService.explainAlert(alertId, user);
        }
        AlertEvent e =
                alertEventRepository
                        .findByIdAndUser_Id(alertId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Alert not found"));
        String text = STUB_EXPLANATION + " " + DISCLAIMER;
        e.setAiExplanationText(text);
        alertEventRepository.save(e);
        return new AlertExplainResponse(text, DISCLAIMER);
    }

    @Transactional
    public void resolve(Long alertId) {
        transitionClosed(alertId, AlertEventStatus.RESOLVED, AuditService.ACTION_ALERT_RESOLVED);
    }

    @Transactional
    public void dismiss(Long alertId) {
        transitionClosed(alertId, AlertEventStatus.DISMISSED, AuditService.ACTION_ALERT_DISMISSED);
    }

    private void transitionClosed(Long alertId, AlertEventStatus target, String auditAction) {
        User user = authService.requireCurrentUser();
        AlertEvent e =
                alertEventRepository
                        .findByIdAndUser_Id(alertId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Alert not found"));
        AlertEventStatus s = e.getStatus();
        if (s == AlertEventStatus.RESOLVED || s == AlertEventStatus.DISMISSED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Alert is already closed");
        }
        if (s != AlertEventStatus.OPEN && s != AlertEventStatus.ACKNOWLEDGED) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Only open or acknowledged alerts can be resolved or dismissed");
        }
        e.setStatus(target);
        alertEventRepository.save(e);
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("title", e.getTitle());
        auditService.record(user, auditAction, "AlertEvent", String.valueOf(e.getId()), meta);
    }

    private AlertEventResponse toResponse(AlertEvent e) {
        Long ruleId = e.getRule() != null ? e.getRule().getId() : null;
        AlertRuleType ruleType = e.getRule() != null ? e.getRule().getRuleType() : null;
        Long portfolioId = e.getPortfolio() != null ? e.getPortfolio().getId() : null;
        Long assetId = e.getAsset() != null ? e.getAsset().getId() : null;
        String symbol = e.getAsset() != null ? e.getAsset().getSymbol() : null;
        return new AlertEventResponse(
                e.getId(),
                ruleId,
                portfolioId,
                assetId,
                symbol,
                e.getSeverity(),
                e.getTitle(),
                e.getDescription(),
                e.getStatus(),
                e.getTriggeredAt(),
                e.getAiExplanationText(),
                ruleType);
    }
}
