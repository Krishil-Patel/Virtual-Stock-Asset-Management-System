package com.treasurylens.services.admin;

import com.treasurylens.services.audit.AuditService;
import com.treasurylens.services.auth.AuthService;

import com.treasurylens.services.ai.PromptLoader;
import com.treasurylens.dtos.admin.AdminHealthResponse;
import com.treasurylens.dtos.admin.AdminSettingResponse;
import com.treasurylens.dtos.admin.AdminSettingsUpdateRequest;
import com.treasurylens.dtos.admin.AuditEventAdminResponse;
import com.treasurylens.dtos.admin.CreatePromptTemplateRequest;
import com.treasurylens.dtos.admin.PromptTemplateAdminResponse;
import com.treasurylens.dtos.admin.UpdatePromptTemplateRequest;
import com.treasurylens.entities.audit.AuditEvent;
import com.treasurylens.entities.settings.PromptTemplate;
import com.treasurylens.entities.settings.SystemSetting;
import com.treasurylens.entities.user.User;
import com.treasurylens.repositories.audit.AuditEventRepository;
import com.treasurylens.repositories.settings.PromptTemplateRepository;
import com.treasurylens.repositories.settings.SystemSettingRepository;
import com.treasurylens.repositories.user.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class AdminService {

    private final AuthService authService;
    private final SystemSettingRepository systemSettingRepository;
    private final PromptTemplateRepository promptTemplateRepository;
    private final AuditEventRepository auditEventRepository;
    private final AuditService auditService;
    private final PromptLoader promptLoader;
    private final UserRepository userRepository;

    public AdminService(
            AuthService authService,
            SystemSettingRepository systemSettingRepository,
            PromptTemplateRepository promptTemplateRepository,
            AuditEventRepository auditEventRepository,
            AuditService auditService,
            PromptLoader promptLoader,
            UserRepository userRepository) {
        this.authService = authService;
        this.systemSettingRepository = systemSettingRepository;
        this.promptTemplateRepository = promptTemplateRepository;
        this.auditEventRepository = auditEventRepository;
        this.auditService = auditService;
        this.promptLoader = promptLoader;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public AdminHealthResponse health() {
        authService.requireCurrentUser();
        try {
            userRepository.count();
            return new AdminHealthResponse("UP", "UP");
        } catch (Exception e) {
            return new AdminHealthResponse("UP", "DOWN");
        }
    }

    @Transactional(readOnly = true)
    public List<AdminSettingResponse> listSettings() {
        authService.requireCurrentUser();
        return systemSettingRepository.findAllByOrderBySettingKeyAsc().stream()
                .map(s -> new AdminSettingResponse(s.getSettingKey(), s.getSettingValue()))
                .toList();
    }

    @Transactional
    public List<AdminSettingResponse> updateSettings(AdminSettingsUpdateRequest request) {
        User admin = authService.requireCurrentUser();
        for (Map.Entry<String, String> e : request.settings().entrySet()) {
            String key = e.getKey() == null ? "" : e.getKey().trim();
            if (key.isEmpty()) {
                continue;
            }
            String value = e.getValue();
            SystemSetting row =
                    systemSettingRepository
                            .findBySettingKey(key)
                            .orElseGet(
                                    () -> {
                                        SystemSetting s = new SystemSetting();
                                        s.setSettingKey(key);
                                        return s;
                                    });
            row.setSettingValue(value);
            systemSettingRepository.save(row);
        }
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("keys", request.settings().keySet());
        auditService.record(admin, AuditService.ACTION_ADMIN_SETTINGS_UPDATED, "SystemSetting", null, meta);
        return listSettings();
    }

    @Transactional(readOnly = true)
    public List<PromptTemplateAdminResponse> listPromptTemplates() {
        authService.requireCurrentUser();
        return promptTemplateRepository.findAll().stream()
                .sorted((a, b) -> a.getTemplateKey().compareToIgnoreCase(b.getTemplateKey()))
                .map(this::toPromptResponse)
                .toList();
    }

    @Transactional
    public PromptTemplateAdminResponse createPromptTemplate(CreatePromptTemplateRequest request) {
        User admin = authService.requireCurrentUser();
        String key = request.templateKey().trim().toLowerCase();
        if (promptTemplateRepository.findByTemplateKey(key).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Template key already exists: " + key);
        }
        PromptTemplate t = new PromptTemplate();
        t.setTemplateKey(key);
        t.setDisplayName(request.displayName().trim());
        t.setBody(request.body());
        t.setActive(request.active() == null || request.active());
        promptTemplateRepository.save(t);
        promptLoader.evictByTemplateKey(key);
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("templateKey", key);
        meta.put("templateId", t.getId());
        auditService.record(
                admin,
                AuditService.ACTION_ADMIN_PROMPT_CREATED,
                "PromptTemplate",
                String.valueOf(t.getId()),
                meta);
        return toPromptResponse(t);
    }

    @Transactional
    public PromptTemplateAdminResponse updatePromptTemplate(Long templateId, UpdatePromptTemplateRequest request) {
        User admin = authService.requireCurrentUser();
        PromptTemplate t =
                promptTemplateRepository
                        .findById(templateId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Template not found"));
        t.setDisplayName(request.displayName().trim());
        t.setBody(request.body());
        t.setActive(request.active());
        promptTemplateRepository.save(t);
        promptLoader.evictByTemplateKey(t.getTemplateKey());
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("templateKey", t.getTemplateKey());
        meta.put("templateId", t.getId());
        auditService.record(admin, AuditService.ACTION_ADMIN_PROMPT_UPDATED, "PromptTemplate", String.valueOf(t.getId()), meta);
        return toPromptResponse(t);
    }

    @Transactional(readOnly = true)
    public Page<AuditEventAdminResponse> listAuditEvents(Pageable pageable) {
        authService.requireCurrentUser();
        return auditEventRepository.findAllByOrderByCreatedAtDesc(pageable).map(this::toAuditResponse);
    }

    private PromptTemplateAdminResponse toPromptResponse(PromptTemplate t) {
        return new PromptTemplateAdminResponse(
                t.getId(),
                t.getTemplateKey(),
                t.getDisplayName(),
                t.getBody(),
                t.isActive(),
                t.getCreatedAt(),
                t.getUpdatedAt());
    }

    private AuditEventAdminResponse toAuditResponse(AuditEvent e) {
        User u = e.getUser();
        return new AuditEventAdminResponse(
                e.getId(),
                u != null ? u.getId() : null,
                u != null ? u.getEmail() : null,
                e.getAction(),
                e.getEntityType(),
                e.getEntityId(),
                e.getMetadata(),
                e.getCreatedAt());
    }
}
