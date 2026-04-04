package com.treasurylens.controllers.dashboard;

import com.treasurylens.dtos.dashboard.DashboardAllocationResponse;
import com.treasurylens.dtos.dashboard.DashboardPerformanceResponse;
import com.treasurylens.dtos.dashboard.DashboardPortfolioHistoryResponse;
import com.treasurylens.dtos.dashboard.DashboardSummaryResponse;
import com.treasurylens.dtos.dashboard.DashboardTopMoversResponse;
import com.treasurylens.services.dashboard.DashboardService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/summary")
    public DashboardSummaryResponse summary() {
        return dashboardService.summary();
    }

    @GetMapping("/performance")
    public DashboardPerformanceResponse performance() {
        return dashboardService.performance();
    }

    @GetMapping("/allocation")
    public DashboardAllocationResponse allocation() {
        return dashboardService.allocation();
    }

    @GetMapping("/top-movers")
    public DashboardTopMoversResponse topMovers() {
        return dashboardService.topMovers();
    }

    @GetMapping("/portfolio-history")
    public DashboardPortfolioHistoryResponse portfolioHistory(
            @RequestParam(name = "days", defaultValue = "90") int days) {
        return dashboardService.portfolioHistory(days);
    }
}
