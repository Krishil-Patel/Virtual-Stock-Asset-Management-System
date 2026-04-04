package com.treasurylens.services.ai;

import com.treasurylens.entities.settings.PromptTemplate;
import com.treasurylens.repositories.settings.PromptTemplateRepository;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.util.StreamUtils;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class PromptLoader {

    private static final String FALLBACK =
            "You are a finance operations assistant for TreasuryLens. Answer only from the provided "
                    + "context. Do not invent positions or prices. If data is missing, say so.";

    private final PromptTemplateRepository promptTemplateRepository;
    private final ConcurrentHashMap<String, String> cache = new ConcurrentHashMap<>();

    public PromptLoader(PromptTemplateRepository promptTemplateRepository) {
        this.promptTemplateRepository = promptTemplateRepository;
    }

    /**
     * Resolves prompt text: active DB template for the logical key derived from {@code classpathRelative}
     * (e.g. {@code prompts/dashboard-summary.txt} → key {@code dashboard-summary}), else classpath file, else
     * fallback string.
     */
    public String load(String classpathRelative) {
        return cache.computeIfAbsent(classpathRelative, this::resolve);
    }

    private String resolve(String classpathRelative) {
        String key = logicalTemplateKey(classpathRelative);
        return promptTemplateRepository
                .findByTemplateKeyAndActiveTrue(key)
                .map(PromptTemplate::getBody)
                .filter(b -> b != null && !b.isBlank())
                .orElseGet(() -> readClasspath(classpathRelative));
    }

    public static String logicalTemplateKey(String classpathRelative) {
        String s = classpathRelative == null ? "" : classpathRelative.trim();
        if (s.startsWith("prompts/")) {
            s = s.substring("prompts/".length());
        }
        if (s.endsWith(".txt")) {
            s = s.substring(0, s.length() - ".txt".length());
        }
        return s;
    }

    public void evict(String classpathRelative) {
        if (classpathRelative != null) {
            cache.remove(classpathRelative);
        }
    }

    /** Call after updating a row in {@code prompt_templates}. */
    public void evictByTemplateKey(String templateKey) {
        if (templateKey == null || templateKey.isBlank()) {
            return;
        }
        cache.remove("prompts/" + templateKey.trim() + ".txt");
    }

    public void evictAll() {
        cache.clear();
    }

    private String readClasspath(String path) {
        try {
            ClassPathResource res = new ClassPathResource(path);
            if (!res.exists()) {
                return FALLBACK;
            }
            return StreamUtils.copyToString(res.getInputStream(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            return FALLBACK;
        }
    }
}
