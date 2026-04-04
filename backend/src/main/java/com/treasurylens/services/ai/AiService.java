package com.treasurylens.services.ai;

import com.treasurylens.services.alert.AlertEventService;
import com.treasurylens.services.auth.AuthService;
import com.treasurylens.services.dashboard.DashboardService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.treasurylens.config.ai.GeminiProperties;
import com.treasurylens.dtos.ai.AiQueryHistoryDetailResponse;
import com.treasurylens.dtos.ai.AiQueryHistoryItemResponse;
import com.treasurylens.dtos.ai.AiTextResponse;
import com.treasurylens.dtos.alert.AlertExplainResponse;
import com.treasurylens.dtos.ai.CopilotQueryRequest;
import com.treasurylens.dtos.dashboard.DashboardAllocationResponse;
import com.treasurylens.dtos.dashboard.DashboardPerformanceResponse;
import com.treasurylens.dtos.dashboard.DashboardSummaryResponse;
import com.treasurylens.dtos.dashboard.DashboardTopMoversResponse;
import com.treasurylens.entities.ai.AiQueryLog;
import com.treasurylens.entities.alert.AlertEvent;
import com.treasurylens.entities.user.User;
import com.treasurylens.enums.ai.AiQueryStatus;
import com.treasurylens.enums.ai.AiQueryType;
import com.treasurylens.repositories.ai.AiQueryLogRepository;
import com.treasurylens.repositories.alert.AlertEventRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

@Service
public class AiService {

    public static final String DISCLAIMER = AlertEventService.DISCLAIMER;

    private static final Logger log = LoggerFactory.getLogger(AiService.class);

    private final GeminiProperties geminiProperties;
    private final GeminiClient geminiClient;
    private final AuthService authService;
    private final DashboardService dashboardService;
    private final AiIntentClassifier intentClassifier;
    private final PromptLoader promptLoader;
    private final AiQueryLogRepository aiQueryLogRepository;
    private final AiQueryLogPersistence aiQueryLogPersistence;
    private final AlertEventRepository alertEventRepository;
    private final ObjectMapper objectMapper;
    private final AiRateLimiter aiRateLimiter;

    public AiService(
            GeminiProperties geminiProperties,
            GeminiClient geminiClient,
            AuthService authService,
            DashboardService dashboardService,
            AiIntentClassifier intentClassifier,
            PromptLoader promptLoader,
            AiQueryLogRepository aiQueryLogRepository,
            AiQueryLogPersistence aiQueryLogPersistence,
            AlertEventRepository alertEventRepository,
            ObjectMapper objectMapper,
            AiRateLimiter aiRateLimiter) {
        this.geminiProperties = geminiProperties;
        this.geminiClient = geminiClient;
        this.authService = authService;
        this.dashboardService = dashboardService;
        this.intentClassifier = intentClassifier;
        this.promptLoader = promptLoader;
        this.aiQueryLogRepository = aiQueryLogRepository;
        this.aiQueryLogPersistence = aiQueryLogPersistence;
        this.alertEventRepository = alertEventRepository;
        this.objectMapper = objectMapper;
        this.aiRateLimiter = aiRateLimiter;
    }

    public boolean isEnabled() {
        return StringUtils.hasText(geminiProperties.getApiKey());
    }

    @Transactional
    public AiTextResponse copilotQuery(CopilotQueryRequest request) {
        requireGemini();
        User user = authService.requireCurrentUser();
        aiRateLimiter.checkAndIncrement(user.getId());
        AiQueryType type = intentClassifier.classify(request.prompt());
        String model = selectModelFor(type);
        String system = promptLoader.load(templatePath(type));
        String contextJson = buildPortfolioContextJson();
        String userMessage =
                "User question:\n"
                        + request.prompt().trim()
                        + "\n\nStructured portfolio context (JSON):\n"
                        + contextJson;
        try {
            String text = geminiClient.generate(model, system, userMessage);
            String hash = sha256Hex(contextJson);
            persistLog(
                    user,
                    type,
                    request.prompt(),
                    type.name(),
                    hash,
                    model,
                    text,
                    AiQueryStatus.SUCCESS);
            return new AiTextResponse(text, DISCLAIMER, model, type.name(), type);
        } catch (Exception e) {
            persistLog(
                    user,
                    type,
                    request.prompt(),
                    type.name(),
                    sha256Hex(contextJson),
                    model,
                    null,
                    AiQueryStatus.FAILED);
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY, "AI request failed: " + e.getMessage(), e);
        }
    }

    @Transactional
    public AiTextResponse dashboardSummary() {
        requireGemini();
        User user = authService.requireCurrentUser();
        aiRateLimiter.checkAndIncrement(user.getId());
        AiQueryType type = AiQueryType.DASHBOARD_SUMMARY;
        String model = geminiProperties.getModelLite();
        String system = promptLoader.load("prompts/dashboard-summary.txt");
        String contextJson = buildPortfolioContextJson();
        String userMessage =
                "Produce a concise dashboard commentary from this JSON only:\n" + contextJson;
        try {
            String text = geminiClient.generate(model, system, userMessage);
            String hash = sha256Hex(contextJson);
            persistLog(
                    user,
                    type,
                    "[dashboard-summary]",
                    type.name(),
                    hash,
                    model,
                    text,
                    AiQueryStatus.SUCCESS);
            return new AiTextResponse(text, DISCLAIMER, model, type.name(), type);
        } catch (Exception e) {
            persistLog(
                    user,
                    type,
                    "[dashboard-summary]",
                    type.name(),
                    sha256Hex(contextJson),
                    model,
                    null,
                    AiQueryStatus.FAILED);
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY, "AI request failed: " + e.getMessage(), e);
        }
    }

    @Transactional
    public AlertExplainResponse explainAlert(Long alertId, User user) {
        requireGemini();
        aiRateLimiter.checkAndIncrement(user.getId());
        AlertEvent event =
                alertEventRepository
                        .findByIdAndUser_Id(alertId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Alert not found"));
        AiQueryType type = AiQueryType.ALERT_EXPLANATION;
        String model = geminiProperties.getModelFast();
        String system = promptLoader.load("prompts/alert-explanation.txt");
        String contextJson = buildAlertContextJson(event);
        String userMessage =
                "Context JSON:\n"
                        + contextJson
                        + "\n\nProvide a concise explanation the user can act on (no trading advice).";
        try {
            String text = geminiClient.generate(model, system, userMessage);
            persistLog(
                    user,
                    type,
                    "alert:" + alertId,
                    type.name(),
                    sha256Hex(contextJson),
                    model,
                    text,
                    AiQueryStatus.SUCCESS);
            event.setAiExplanationText(text + " " + DISCLAIMER);
            alertEventRepository.save(event);
            return new AlertExplainResponse(text, DISCLAIMER);
        } catch (Exception e) {
            persistLog(
                    user,
                    type,
                    "alert:" + alertId,
                    type.name(),
                    sha256Hex(contextJson),
                    model,
                    null,
                    AiQueryStatus.FAILED);
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY, "AI request failed: " + e.getMessage(), e);
        }
    }

    @Transactional(readOnly = true)
    public Page<AiQueryHistoryItemResponse> queryHistory(Pageable pageable) {
        User user = authService.requireCurrentUser();
        return aiQueryLogRepository
                .findByUserIdOrderByCreatedAtDesc(user.getId(), pageable)
                .map(this::toHistoryItem);
    }

    @Transactional(readOnly = true)
    public AiQueryHistoryDetailResponse getQueryHistoryItem(Long id) {
        User user = authService.requireCurrentUser();
        AiQueryLog log =
                aiQueryLogRepository
                        .findById(id)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Query not found"));
        if (!log.getUser().getId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Query not found");
        }
        return new AiQueryHistoryDetailResponse(
                log.getId(),
                log.getQueryType(),
                log.getUserPrompt(),
                log.getNormalizedIntent(),
                log.getModelName(),
                log.getResponseText(),
                log.getStatus(),
                log.getCreatedAt());
    }

    /**
     * Optional Gemini narration for exports; never throws — failures yield empty and are logged.
     */
    @Transactional
    public Optional<String> tryReportNarrative(User user, Map<String, Object> context) {
        if (!isEnabled()) {
            return Optional.empty();
        }
        String contextJson;
        try {
            contextJson = objectMapper.writeValueAsString(context);
        } catch (JsonProcessingException e) {
            return Optional.empty();
        }
        String model = geminiProperties.getModelLite();
        try {
            aiRateLimiter.checkAndIncrement(user.getId());
            String system = promptLoader.load("prompts/weekly-report-summary.txt");
            String userMessage = "WEEK_CONTEXT JSON:\n" + contextJson;
            String text = geminiClient.generate(model, system, userMessage);
            persistLog(
                    user,
                    AiQueryType.REPORT_NARRATIVE,
                    "[report-narrative]",
                    AiQueryType.REPORT_NARRATIVE.name(),
                    sha256Hex(contextJson),
                    model,
                    text,
                    AiQueryStatus.SUCCESS);
            return Optional.of(text);
        } catch (Exception e) {
            log.warn("Report narrative failed: {}", e.getMessage());
            persistLog(
                    user,
                    AiQueryType.REPORT_NARRATIVE,
                    "[report-narrative]",
                    AiQueryType.REPORT_NARRATIVE.name(),
                    sha256Hex(contextJson),
                    model,
                    null,
                    AiQueryStatus.FAILED);
            return Optional.empty();
        }
    }

    private void requireGemini() {
        if (!isEnabled()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE, "GEMINI_API_KEY is not configured");
        }
    }

    private String selectModelFor(AiQueryType type) {
        return switch (type) {
            case DASHBOARD_SUMMARY, WEEKLY_SUMMARY -> geminiProperties.getModelLite();
            default -> geminiProperties.getModelFast();
        };
    }

    private String templatePath(AiQueryType type) {
        return switch (type) {
            case DASHBOARD_SUMMARY, WEEKLY_SUMMARY -> "prompts/dashboard-summary.txt";
            case ALERT_EXPLANATION -> "prompts/alert-explanation.txt";
            default -> "prompts/copilot-general.txt";
        };
    }

    private String buildPortfolioContextJson() {
        try {
            DashboardSummaryResponse summary = dashboardService.summary();
            DashboardAllocationResponse allocation = dashboardService.allocation();
            DashboardTopMoversResponse movers = dashboardService.topMovers();
            DashboardPerformanceResponse performance = dashboardService.performance();
            Map<String, Object> root = new LinkedHashMap<>();
            root.put("dashboardSummary", summary);
            root.put("allocation", allocation);
            root.put("topMovers", movers);
            root.put("performance", performance);
            return objectMapper.writeValueAsString(root);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    private String buildAlertContextJson(AlertEvent e) {
        try {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("title", e.getTitle());
            m.put("description", e.getDescription());
            m.put("severity", e.getSeverity().name());
            m.put("status", e.getStatus().name());
            m.put("triggeredAt", e.getTriggeredAt().toString());
            if (e.getAsset() != null) {
                m.put("assetSymbol", e.getAsset().getSymbol());
                m.put("assetName", e.getAsset().getName());
            }
            if (e.getRule() != null) {
                m.put("ruleType", e.getRule().getRuleType().name());
            }
            return objectMapper.writeValueAsString(m);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private void persistLog(
            User user,
            AiQueryType type,
            String prompt,
            String intent,
            String payloadHash,
            String model,
            String response,
            AiQueryStatus status) {
        AiQueryLog log = new AiQueryLog();
        log.setUser(user);
        log.setQueryType(type);
        log.setUserPrompt(prompt);
        log.setNormalizedIntent(intent);
        log.setRequestPayloadHash(truncate(payloadHash, 128));
        log.setModelName(truncate(model, 128));
        log.setResponseText(response);
        log.setStatus(status);
        aiQueryLogPersistence.save(log);
    }

    private static String truncate(String s, int max) {
        if (s == null) {
            return null;
        }
        return s.length() <= max ? s : s.substring(0, max);
    }

    private static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            return "unknown";
        }
    }

    private AiQueryHistoryItemResponse toHistoryItem(AiQueryLog log) {
        String preview = log.getResponseText();
        if (preview != null && preview.length() > 240) {
            preview = preview.substring(0, 240) + "…";
        }
        return new AiQueryHistoryItemResponse(
                log.getId(),
                log.getQueryType(),
                log.getUserPrompt(),
                log.getNormalizedIntent(),
                log.getModelName(),
                preview,
                log.getStatus(),
                log.getCreatedAt());
    }
}
