package com.treasurylens.controllers.market;

import com.treasurylens.dtos.market.MarketNewsItemResponse;
import com.treasurylens.enums.asset.AssetType;
import com.treasurylens.services.marketdata.MarketNewsService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

@RestController
@RequestMapping("/api/v1/market")
public class MarketNewsController {

    private final MarketNewsService marketNewsService;

    public MarketNewsController(MarketNewsService marketNewsService) {
        this.marketNewsService = marketNewsService;
    }

    /**
     * Yahoo Finance RSS headlines. Pass {@code symbols} (and optional parallel {@code types}) from
     * portfolio holdings for relevance; omit both to get broad market stories only.
     */
    @GetMapping("/news")
    public List<MarketNewsItemResponse> news(
            @RequestParam(required = false) String symbols,
            @RequestParam(required = false) String types,
            @RequestParam(defaultValue = "3") int limit) {
        List<String> symList = parseCsv(symbols);
        List<AssetType> typeList = parseAssetTypes(types, symList.size());
        return marketNewsService.topNews(symList, typeList, limit);
    }

    private static List<String> parseCsv(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        return Arrays.stream(raw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }

    private static List<AssetType> parseAssetTypes(String raw, int symbolCount) {
        if (symbolCount == 0) {
            return List.of();
        }
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        List<AssetType> parsed =
                Arrays.stream(raw.split(","))
                        .map(String::trim)
                        .filter(s -> !s.isEmpty())
                        .map(
                                s -> {
                                    try {
                                        return AssetType.valueOf(s.toUpperCase(Locale.ROOT));
                                    } catch (IllegalArgumentException e) {
                                        return AssetType.STOCK;
                                    }
                                })
                        .toList();
        if (parsed.size() >= symbolCount) {
            return new ArrayList<>(parsed.subList(0, symbolCount));
        }
        List<AssetType> out = new ArrayList<>(parsed);
        while (out.size() < symbolCount) {
            out.add(AssetType.STOCK);
        }
        return out;
    }
}
