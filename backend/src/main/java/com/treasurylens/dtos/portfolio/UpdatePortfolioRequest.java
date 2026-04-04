package com.treasurylens.dtos.portfolio;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdatePortfolioRequest(
        @NotBlank @Size(max = 255) String name,
        @NotBlank @Size(min = 3, max = 8) String baseCurrency,
        @Size(max = 2000) String description
) {
}
