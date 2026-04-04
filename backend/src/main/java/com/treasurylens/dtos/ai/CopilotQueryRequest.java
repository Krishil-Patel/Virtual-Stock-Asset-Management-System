package com.treasurylens.dtos.ai;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CopilotQueryRequest(
        @NotBlank @Size(max = 8000) String prompt) {
}
