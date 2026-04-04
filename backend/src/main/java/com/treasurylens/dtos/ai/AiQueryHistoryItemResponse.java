package com.treasurylens.dtos.ai;

import com.treasurylens.enums.ai.AiQueryStatus;
import com.treasurylens.enums.ai.AiQueryType;

import java.time.Instant;

public record AiQueryHistoryItemResponse(
        Long id,
        AiQueryType queryType,
        String userPrompt,
        String normalizedIntent,
        String modelName,
        String responsePreview,
        AiQueryStatus status,
        Instant createdAt) {
}
