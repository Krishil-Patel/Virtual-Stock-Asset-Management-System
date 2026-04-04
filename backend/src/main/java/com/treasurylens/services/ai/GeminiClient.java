package com.treasurylens.services.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.treasurylens.config.ai.GeminiProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
public class GeminiClient {

    private static final Logger log = LoggerFactory.getLogger(GeminiClient.class);

    private final GeminiProperties properties;
    private final ObjectMapper objectMapper;
    private final RestClient restClient;

    public GeminiClient(GeminiProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.restClient = RestClient.create();
    }

    public String generate(String model, String systemInstruction, String userText) {
        if (!StringUtils.hasText(properties.getApiKey())) {
            throw new IllegalStateException("GEMINI_API_KEY is not configured");
        }
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            if (StringUtils.hasText(systemInstruction)) {
                body.put(
                        "systemInstruction",
                        Map.of("parts", List.of(Map.of("text", systemInstruction))));
            }
            body.put(
                    "contents",
                    List.of(
                            Map.of(
                                    "role",
                                    "user",
                                    "parts",
                                    List.of(Map.of("text", userText == null ? "" : userText)))));
            body.put(
                    "generationConfig",
                    Map.of(
                            "temperature",
                            0.35,
                            "maxOutputTokens",
                            2048));

            String json = objectMapper.writeValueAsString(body);
            String base = properties.getBaseUrl().replaceAll("/+$", "");
            String key =
                    URLEncoder.encode(properties.getApiKey().trim(), StandardCharsets.UTF_8);
            URI uri =
                    URI.create(base + "/v1beta/models/" + model + ":generateContent?key=" + key);

            String responseBody =
                    restClient
                            .post()
                            .uri(uri)
                            .contentType(MediaType.APPLICATION_JSON)
                            .body(json)
                            .retrieve()
                            .body(String.class);

            JsonNode root = objectMapper.readTree(responseBody);
            if (root.has("error")) {
                String msg = root.path("error").path("message").asText("Gemini API error");
                throw new IllegalStateException(msg);
            }
            JsonNode text =
                    root.path("candidates")
                            .path(0)
                            .path("content")
                            .path("parts")
                            .path(0)
                            .path("text");
            if (text.isMissingNode() || !text.isTextual()) {
                log.warn("Unexpected Gemini response shape");
                throw new IllegalStateException("No text in Gemini response");
            }
            return text.asText();
        } catch (RestClientException e) {
            log.warn("Gemini HTTP error: {}", e.getMessage());
            throw new IllegalStateException("Gemini request failed: " + e.getMessage(), e);
        } catch (IllegalStateException e) {
            throw e;
        } catch (Exception e) {
            log.warn("Gemini call failed: {}", e.getMessage());
            throw new IllegalStateException(e.getMessage(), e);
        }
    }
}
