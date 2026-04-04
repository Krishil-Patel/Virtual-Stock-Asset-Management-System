package com.treasurylens.dtos.dashboard;

import java.math.BigDecimal;
import java.util.List;

public record DashboardAllocationResponse(
        List<AllocationSlice> byAssetType, List<AllocationSlice> topSymbols) {

    public record AllocationSlice(String key, String label, BigDecimal value, BigDecimal weightPct) {}
}
