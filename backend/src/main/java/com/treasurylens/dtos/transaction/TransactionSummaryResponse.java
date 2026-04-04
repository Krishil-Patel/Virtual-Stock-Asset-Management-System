package com.treasurylens.dtos.transaction;

import java.math.BigDecimal;

public record TransactionSummaryResponse(
        int rowCount,
        BigDecimal inflows,
        BigDecimal outflows,
        BigDecimal feesTotal,
        int rowsWithFee,
        int largeNotionalCount) {}
