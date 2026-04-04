package com.treasurylens.dtos.transaction;

import com.treasurylens.enums.asset.AssetType;
import com.treasurylens.enums.transaction.TransactionType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;

public record UpdateTransactionRequest(
        @NotNull Long portfolioId,
        Long assetId,
        @Size(max = 64) String symbol,
        @Size(max = 512) String assetName,
        AssetType assetType,
        @NotNull TransactionType type,
        @NotNull BigDecimal quantity,
        BigDecimal unitPrice,
        BigDecimal fee,
        BigDecimal totalAmount,
        @NotNull Instant transactionDate,
        @Size(max = 4000) String notes,
        @Size(max = 64) String source) {
}
