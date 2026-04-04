package com.treasurylens.controllers.alert;

import com.treasurylens.dtos.alert.AlertEventResponse;
import com.treasurylens.dtos.alert.AlertExplainResponse;
import com.treasurylens.enums.alert.AlertEventStatus;
import com.treasurylens.enums.alert.AlertRuleType;
import com.treasurylens.enums.alert.AlertSeverity;
import com.treasurylens.services.alert.AlertEventService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/alerts")
public class AlertsController {

    private final AlertEventService alertEventService;

    public AlertsController(AlertEventService alertEventService) {
        this.alertEventService = alertEventService;
    }

    @GetMapping
    public Page<AlertEventResponse> listEvents(
            @RequestParam(required = false) AlertEventStatus status,
            @RequestParam(required = false) AlertSeverity severity,
            @RequestParam(required = false) AlertRuleType ruleType,
            @PageableDefault(size = 20, sort = "triggeredAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return alertEventService.listEvents(status, severity, ruleType, pageable);
    }

    @GetMapping("/{alertId}")
    public AlertEventResponse getEvent(@PathVariable Long alertId) {
        return alertEventService.getEvent(alertId);
    }

    @PostMapping("/{alertId}/acknowledge")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void acknowledge(@PathVariable Long alertId) {
        alertEventService.acknowledge(alertId);
    }

    @PostMapping("/{alertId}/resolve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resolve(@PathVariable Long alertId) {
        alertEventService.resolve(alertId);
    }

    @PostMapping("/{alertId}/dismiss")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void dismiss(@PathVariable Long alertId) {
        alertEventService.dismiss(alertId);
    }

    @PostMapping("/{alertId}/explain")
    public AlertExplainResponse explain(@PathVariable Long alertId) {
        return alertEventService.explain(alertId);
    }
}
