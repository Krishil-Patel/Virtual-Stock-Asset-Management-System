package com.treasurylens.dtos.ai;

import com.treasurylens.enums.ai.AiQueryType;

public record AiTextResponse(
        String text, String disclaimer, String model, String normalizedIntent, AiQueryType queryType) {
}
