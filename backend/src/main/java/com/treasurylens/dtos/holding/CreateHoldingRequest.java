package com.treasurylens.dtos.holding;

import com.treasurylens.enums.asset.AssetType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record CreateHoldingRequest(
        Long assetId,
        @Size(max = 64) String symbol,
        @Size(max = 512) String assetName,
        AssetType assetType,
        @NotNull @DecimalMin(value = "0.0", inclusive = false) BigDecimal quantity,
        @DecimalMin(value = "0.0") BigDecimal averageCost
) {
}
