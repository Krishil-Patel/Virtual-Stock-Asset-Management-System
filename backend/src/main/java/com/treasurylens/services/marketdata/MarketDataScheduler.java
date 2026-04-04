package com.treasurylens.services.marketdata;

import com.treasurylens.dtos.market.MarketRefreshResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@ConditionalOnProperty(name = "app.marketdata.enabled", havingValue = "true", matchIfMissing = true)
public class MarketDataScheduler {

    private static final Logger log = LoggerFactory.getLogger(MarketDataScheduler.class);

    private final MarketPriceRefreshService marketPriceRefreshService;

    public MarketDataScheduler(MarketPriceRefreshService marketPriceRefreshService) {
        this.marketPriceRefreshService = marketPriceRefreshService;
    }

    @Scheduled(cron = "${app.marketdata.cron:0 0 * * * *}")
    public void scheduledPriceSync() {
        try {
            MarketRefreshResponse result = marketPriceRefreshService.refresh(List.of());
            log.info(
                    "Scheduled market refresh: considered={}, applied={}, failures={}",
                    result.assetsConsidered(),
                    result.pricesApplied(),
                    result.failures());
        } catch (Exception e) {
            log.warn("Scheduled market refresh failed: {}", e.getMessage());
        }
    }
}
