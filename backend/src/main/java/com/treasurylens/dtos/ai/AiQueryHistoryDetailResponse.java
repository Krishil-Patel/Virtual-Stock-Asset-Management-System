package com.treasurylens.dtos.ai;

import com.treasurylens.enums.ai.AiQueryStatus;
import com.treasurylens.enums.ai.AiQueryType;

import java.time.Instant;

/** Full AI query log entry for a single history item (not truncated). */
public record AiQueryHistoryDetailResponse(
        Long id,
        AiQueryType queryType,
        String userPrompt,
        String normalizedIntent,
        String modelName,
        String responseText,
        AiQueryStatus status,
        Instant createdAt) {}
