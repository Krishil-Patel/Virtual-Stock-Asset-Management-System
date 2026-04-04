package com.treasurylens.controllers.admin;

import com.treasurylens.utils.security.AdminRoleExpressions;
import com.treasurylens.dtos.admin.AdminHealthResponse;
import com.treasurylens.dtos.admin.AdminSettingResponse;
import com.treasurylens.dtos.admin.AdminSettingsUpdateRequest;
import com.treasurylens.dtos.admin.AuditEventAdminResponse;
import com.treasurylens.dtos.admin.CreatePromptTemplateRequest;
import com.treasurylens.dtos.admin.PromptTemplateAdminResponse;
import com.treasurylens.dtos.admin.UpdatePromptTemplateRequest;
import com.treasurylens.services.admin.AdminService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/health")
    @PreAuthorize(AdminRoleExpressions.READ)
    public AdminHealthResponse health() {
        return adminService.health();
    }

    @GetMapping("/settings")
    @PreAuthorize(AdminRoleExpressions.READ)
    public List<AdminSettingResponse> getSettings() {
        return adminService.listSettings();
    }

    @PutMapping("/settings")
    @PreAuthorize(AdminRoleExpressions.WRITE_ADMIN)
    public List<AdminSettingResponse> putSettings(@Valid @RequestBody AdminSettingsUpdateRequest request) {
        return adminService.updateSettings(request);
    }

    @GetMapping("/prompt-templates")
    @PreAuthorize(AdminRoleExpressions.READ)
    public List<PromptTemplateAdminResponse> listPromptTemplates() {
        return adminService.listPromptTemplates();
    }

    @PostMapping("/prompt-templates")
    @PreAuthorize(AdminRoleExpressions.WRITE_ADMIN)
    @ResponseStatus(HttpStatus.CREATED)
    public PromptTemplateAdminResponse createPromptTemplate(@Valid @RequestBody CreatePromptTemplateRequest request) {
        return adminService.createPromptTemplate(request);
    }

    @PutMapping("/prompt-templates/{templateId}")
    @PreAuthorize(AdminRoleExpressions.WRITE_ADMIN)
    public PromptTemplateAdminResponse updatePromptTemplate(
            @PathVariable Long templateId, @Valid @RequestBody UpdatePromptTemplateRequest request) {
        return adminService.updatePromptTemplate(templateId, request);
    }

    @GetMapping("/audit")
    @PreAuthorize(AdminRoleExpressions.READ)
    public Page<AuditEventAdminResponse> listAudit(
            @PageableDefault(size = 50, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return adminService.listAuditEvents(pageable);
    }
}
