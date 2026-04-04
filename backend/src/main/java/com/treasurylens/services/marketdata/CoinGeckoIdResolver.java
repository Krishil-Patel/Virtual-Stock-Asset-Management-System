package com.treasurylens.services.marketdata;

import com.treasurylens.config.marketdata.MarketDataProperties;
import com.treasurylens.entities.asset.Asset;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component
public class CoinGeckoIdResolver {

    private final MarketDataProperties properties;

    public CoinGeckoIdResolver(MarketDataProperties properties) {
        this.properties = properties;
    }

    /**
     * Prefer {@link Asset#getExternalId()} when set (CoinGecko coin id), else YAML symbol map
     * (e.g. BTC → bitcoin).
     */
    public Optional<String> resolveCoinGeckoId(Asset asset) {
        if (asset.getExternalId() != null && !asset.getExternalId().isBlank()) {
            return Optional.of(asset.getExternalId().trim().toLowerCase());
        }
        String sym = asset.getSymbol().trim().toUpperCase();
        String id = properties.getCoingeckoSymbolMap().get(sym);
        if (id == null || id.isBlank()) {
            return Optional.empty();
        }
        return Optional.of(id.trim().toLowerCase());
    }
}
