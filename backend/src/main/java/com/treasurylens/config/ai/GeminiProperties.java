package com.treasurylens.config.ai;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.gemini")
public class GeminiProperties {

    private String apiKey = "";
    private String baseUrl = "https://generativelanguage.googleapis.com";
    /** Used for heavier / general copilot prompts. */
    private String modelFast = "gemini-2.0-flash";
    /** Used for short summaries when available. */
    private String modelLite = "gemini-2.0-flash";
    private int maxRequestsPerUserPerDay = 50;

    public String getApiKey() {
        return apiKey;
    }

    public void setApiKey(String apiKey) {
        this.apiKey = apiKey;
    }

    public String getBaseUrl() {
        return baseUrl;
    }

    public void setBaseUrl(String baseUrl) {
        this.baseUrl = baseUrl;
    }

    public String getModelFast() {
        return modelFast;
    }

    public void setModelFast(String modelFast) {
        this.modelFast = modelFast;
    }

    public String getModelLite() {
        return modelLite;
    }

    public void setModelLite(String modelLite) {
        this.modelLite = modelLite;
    }

    public int getMaxRequestsPerUserPerDay() {
        return maxRequestsPerUserPerDay;
    }

    public void setMaxRequestsPerUserPerDay(int maxRequestsPerUserPerDay) {
        this.maxRequestsPerUserPerDay = maxRequestsPerUserPerDay;
    }
}
