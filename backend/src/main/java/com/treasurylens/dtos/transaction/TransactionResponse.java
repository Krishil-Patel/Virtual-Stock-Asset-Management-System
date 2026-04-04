package com.treasurylens.dtos.transaction;

import com.treasurylens.enums.asset.AssetType;
import com.treasurylens.enums.transaction.TransactionType;

import java.math.BigDecimal;
import java.time.Instant;

public record TransactionResponse(
        Long id,
        Long portfolioId,
        Long assetId,
        String assetSymbol,
        String assetName,
        AssetType assetType,
        TransactionType type,
        BigDecimal quantity,
        BigDecimal unitPrice,
        BigDecimal fee,
        BigDecimal totalAmount,
        Instant transactionDate,
        String notes,
        String source,
        Instant createdAt,
        Instant updatedAt) {
}
