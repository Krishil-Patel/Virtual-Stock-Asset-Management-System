package com.treasurylens.controllers.market;

import com.treasurylens.utils.security.AdminRoleExpressions;
import com.treasurylens.dtos.market.MarketQuoteResponse;
import com.treasurylens.dtos.market.MarketRefreshResponse;
import com.treasurylens.enums.asset.AssetType;
import com.treasurylens.services.marketdata.MarketPriceRefreshService;
import com.treasurylens.services.marketdata.MarketQuoteService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Arrays;
import java.util.List;

@RestController
@RequestMapping("/api/v1/market")
public class MarketDataController {

    private final MarketPriceRefreshService marketPriceRefreshService;
    private final MarketQuoteService marketQuoteService;

    public MarketDataController(
            MarketPriceRefreshService marketPriceRefreshService, MarketQuoteService marketQuoteService) {
        this.marketPriceRefreshService = marketPriceRefreshService;
        this.marketQuoteService = marketQuoteService;
    }

    /** Live USD price for a symbol (Finnhub stocks, CoinGecko crypto). */
    @GetMapping("/quote")
    public MarketQuoteResponse quote(
            @RequestParam String symbol, @RequestParam(name = "assetType") AssetType assetType) {
        return marketQuoteService.quote(symbol, assetType);
    }

    /**
     * Fetches latest prices for assets that appear in holdings (optional symbol filter), writes
     * {@link com.treasurylens.entities.asset.PriceSnapshot}s, and updates holding valuations.
     */
    @PostMapping("/refresh")
    @PreAuthorize(AdminRoleExpressions.MARKET_REFRESH)
    public MarketRefreshResponse refresh(@RequestParam(required = false) String symbols) {
        List<String> list =
                symbols == null || symbols.isBlank()
                        ? List.of()
                        : Arrays.stream(symbols.split(","))
                                .map(String::trim)
                                .filter(s -> !s.isEmpty())
                                .toList();
        return marketPriceRefreshService.refresh(list);
    }
}
