package com.treasurylens.controllers.alert;

import com.treasurylens.dtos.alert.AlertRuleResponse;
import com.treasurylens.dtos.alert.CreateAlertRuleRequest;
import com.treasurylens.dtos.alert.UpdateAlertRuleRequest;
import com.treasurylens.services.alert.AlertRuleService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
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
@RequestMapping("/api/v1/alerts/rules")
public class AlertRulesController {

    private final AlertRuleService alertRuleService;

    public AlertRulesController(AlertRuleService alertRuleService) {
        this.alertRuleService = alertRuleService;
    }

    @GetMapping
    public List<AlertRuleResponse> listRules() {
        return alertRuleService.listRules();
    }

    @GetMapping("/{ruleId}")
    public AlertRuleResponse getRule(@PathVariable Long ruleId) {
        return alertRuleService.getRule(ruleId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AlertRuleResponse createRule(@Valid @RequestBody CreateAlertRuleRequest request) {
        return alertRuleService.createRule(request);
    }

    @PutMapping("/{ruleId}")
    public AlertRuleResponse updateRule(
            @PathVariable Long ruleId, @Valid @RequestBody UpdateAlertRuleRequest request) {
        return alertRuleService.updateRule(ruleId, request);
    }

    @DeleteMapping("/{ruleId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteRule(@PathVariable Long ruleId) {
        alertRuleService.deleteRule(ruleId);
    }
}
