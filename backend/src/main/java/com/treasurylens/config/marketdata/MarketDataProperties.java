package com.treasurylens.config.marketdata;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.LinkedHashMap;
import java.util.Map;

@ConfigurationProperties(prefix = "app.marketdata")
public class MarketDataProperties {

    private boolean enabled = true;
    private String coingeckoBaseUrl = "https://api.coingecko.com/api/v3";
    private String finnhubBaseUrl = "https://finnhub.io/api/v1";
    private String stockApiKey = "";
    /** Spring 6-field cron (seconds first). Default: hourly at minute 0. */
    private String cron = "0 0 * * * *";

    private Map<String, String> coingeckoSymbolMap = new LinkedHashMap<>();

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public String getCoingeckoBaseUrl() {
        return coingeckoBaseUrl;
    }

    public void setCoingeckoBaseUrl(String coingeckoBaseUrl) {
        this.coingeckoBaseUrl = coingeckoBaseUrl;
    }

    public String getFinnhubBaseUrl() {
        return finnhubBaseUrl;
    }

    public void setFinnhubBaseUrl(String finnhubBaseUrl) {
        this.finnhubBaseUrl = finnhubBaseUrl;
    }

    public String getStockApiKey() {
        return stockApiKey;
    }

    public void setStockApiKey(String stockApiKey) {
        this.stockApiKey = stockApiKey;
    }

    public String getCron() {
        return cron;
    }

    public void setCron(String cron) {
        this.cron = cron;
    }

    public Map<String, String> getCoingeckoSymbolMap() {
        return coingeckoSymbolMap;
    }

    public void setCoingeckoSymbolMap(Map<String, String> coingeckoSymbolMap) {
        this.coingeckoSymbolMap = coingeckoSymbolMap;
    }
}
