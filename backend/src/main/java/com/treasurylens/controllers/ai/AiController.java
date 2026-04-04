package com.treasurylens.controllers.ai;

import com.treasurylens.dtos.ai.AiQueryHistoryDetailResponse;
import com.treasurylens.dtos.ai.AiQueryHistoryItemResponse;
import com.treasurylens.dtos.ai.AiTextResponse;
import com.treasurylens.dtos.ai.CopilotQueryRequest;
import com.treasurylens.services.ai.AiService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/ai")
public class AiController {

    private final AiService aiService;

    public AiController(AiService aiService) {
        this.aiService = aiService;
    }

    @PostMapping("/copilot/query")
    public AiTextResponse copilot(@Valid @RequestBody CopilotQueryRequest request) {
        return aiService.copilotQuery(request);
    }

    @PostMapping("/dashboard-summary")
    public AiTextResponse dashboardSummary() {
        return aiService.dashboardSummary();
    }

    @GetMapping("/query-history")
    public Page<AiQueryHistoryItemResponse> queryHistory(
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return aiService.queryHistory(pageable);
    }

    @GetMapping("/query-history/{id}")
    public AiQueryHistoryDetailResponse queryHistoryItem(@PathVariable Long id) {
        return aiService.getQueryHistoryItem(id);
    }
}
