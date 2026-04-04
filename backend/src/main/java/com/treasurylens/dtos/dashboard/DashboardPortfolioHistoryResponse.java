package com.treasurylens.dtos.dashboard;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record DashboardPortfolioHistoryResponse(List<Point> points, String methodologyNote) {

    public record Point(Instant timestamp, BigDecimal value) {}
}
