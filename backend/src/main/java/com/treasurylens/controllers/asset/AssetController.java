package com.treasurylens.controllers.asset;

import com.treasurylens.dtos.asset.AssetOverviewResponse;
import com.treasurylens.dtos.asset.AssetPriceHistoryResponse;
import com.treasurylens.services.asset.AssetService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/assets")
public class AssetController {

    private final AssetService assetService;

    public AssetController(AssetService assetService) {
        this.assetService = assetService;
    }

    @GetMapping("/{symbol}/overview")
    public AssetOverviewResponse overview(@PathVariable String symbol) {
        return assetService.overview(symbol);
    }

    @GetMapping("/{symbol}/price-history")
    public AssetPriceHistoryResponse priceHistory(
            @PathVariable String symbol,
            @RequestParam(name = "range", defaultValue = "30D") String range) {
        return assetService.priceHistory(symbol, range);
    }
}
