package com.treasurylens.services.audit;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.treasurylens.entities.audit.AuditEvent;
import com.treasurylens.entities.user.User;
import com.treasurylens.repositories.audit.AuditEventRepository;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
public class AuditService {

    public static final String ACTION_REPORT_GENERATED = "REPORT_GENERATED";
    public static final String ACTION_REPORT_REGENERATED = "REPORT_REGENERATED";
    public static final String ACTION_ADMIN_SETTINGS_UPDATED = "ADMIN_SETTINGS_UPDATED";
    public static final String ACTION_ADMIN_PROMPT_UPDATED = "ADMIN_PROMPT_TEMPLATE_UPDATED";
    public static final String ACTION_ADMIN_PROMPT_CREATED = "ADMIN_PROMPT_TEMPLATE_CREATED";

    public static final String ACTION_PORTFOLIO_CREATED = "PORTFOLIO_CREATED";
    public static final String ACTION_PORTFOLIO_UPDATED = "PORTFOLIO_UPDATED";
    public static final String ACTION_PORTFOLIO_DELETED = "PORTFOLIO_DELETED";

    public static final String ACTION_HOLDING_CREATED = "HOLDING_CREATED";
    public static final String ACTION_HOLDING_UPDATED = "HOLDING_UPDATED";
    public static final String ACTION_HOLDING_DELETED = "HOLDING_DELETED";

    public static final String ACTION_TRANSACTION_CREATED = "TRANSACTION_CREATED";
    public static final String ACTION_TRANSACTION_UPDATED = "TRANSACTION_UPDATED";
    public static final String ACTION_TRANSACTION_DELETED = "TRANSACTION_DELETED";

    public static final String ACTION_ALERT_RULE_CREATED = "ALERT_RULE_CREATED";
    public static final String ACTION_ALERT_RULE_UPDATED = "ALERT_RULE_UPDATED";
    public static final String ACTION_ALERT_RULE_DELETED = "ALERT_RULE_DELETED";

    public static final String ACTION_ALERT_ACKNOWLEDGED = "ALERT_ACKNOWLEDGED";
    public static final String ACTION_ALERT_RESOLVED = "ALERT_RESOLVED";
    public static final String ACTION_ALERT_DISMISSED = "ALERT_DISMISSED";

    private final AuditEventRepository auditEventRepository;
    private final ObjectMapper objectMapper;

    public AuditService(AuditEventRepository auditEventRepository, ObjectMapper objectMapper) {
        this.auditEventRepository = auditEventRepository;
        this.objectMapper = objectMapper;
    }

    /**
     * Persists an audit row in the caller's transaction (rolls back with the business operation).
     */
    public void record(User user, String action, String entityType, String entityId, Map<String, Object> metadata) {
        AuditEvent e = new AuditEvent();
        e.setUser(user);
        e.setAction(action);
        e.setEntityType(entityType);
        e.setEntityId(entityId);
        e.setMetadata(toJson(metadata));
        auditEventRepository.save(e);
    }

    public void recordReportGenerated(User user, Long reportId, Map<String, Object> metadata) {
        record(
                user,
                ACTION_REPORT_GENERATED,
                "Report",
                reportId != null ? String.valueOf(reportId) : null,
                metadata);
    }

    public void recordReportRegenerated(User user, Long reportId, Map<String, Object> metadata) {
        record(
                user,
                ACTION_REPORT_REGENERATED,
                "Report",
                reportId != null ? String.valueOf(reportId) : null,
                metadata);
    }

    private String toJson(Map<String, Object> metadata) {
        if (metadata == null || metadata.isEmpty()) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(metadata);
        } catch (JsonProcessingException ex) {
            return "{\"error\":\"metadata_serialization_failed\"}";
        }
    }
}
