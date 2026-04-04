package com.treasurylens.dtos.dashboard;

import java.math.BigDecimal;
import java.util.List;

public record DashboardPerformanceResponse(
        List<PeriodReturn> periods,
        String methodologyNote) {

    public record PeriodReturn(String label, BigDecimal returnPct) {}
}
