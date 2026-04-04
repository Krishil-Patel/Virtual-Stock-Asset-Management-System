package com.treasurylens.config.ai;

import com.treasurylens.entities.settings.PromptTemplate;
import com.treasurylens.repositories.settings.PromptTemplateRepository;
import com.treasurylens.services.ai.PromptLoader;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StreamUtils;

import java.nio.charset.StandardCharsets;

/**
 * Migrates older DB-seeded {@code copilot-general} prompts that refused any answer not grounded in
 * portfolio JSON. Replaces with the current classpath version when the legacy marker is still present.
 */
@Component
public class CopilotGeneralPromptRefreshRunner implements ApplicationRunner {

    /** Legacy system prompt line that caused refusals on general ticker/market questions. */
    private static final String LEGACY_MARKER = "Answer using only the structured context JSON";

    private final PromptTemplateRepository promptTemplateRepository;
    private final PromptLoader promptLoader;

    public CopilotGeneralPromptRefreshRunner(
            PromptTemplateRepository promptTemplateRepository, PromptLoader promptLoader) {
        this.promptTemplateRepository = promptTemplateRepository;
        this.promptLoader = promptLoader;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        promptTemplateRepository
                .findByTemplateKey("copilot-general")
                .filter(t -> t.getBody() != null && t.getBody().contains(LEGACY_MARKER))
                .ifPresent(
                        t -> {
                            String updated = readClasspath("prompts/copilot-general.txt");
                            if (updated != null && !updated.isBlank()) {
                                t.setBody(updated);
                                promptTemplateRepository.save(t);
                                promptLoader.evictByTemplateKey("copilot-general");
                            }
                        });
    }

    private static String readClasspath(String path) {
        try {
            ClassPathResource res = new ClassPathResource(path);
            if (!res.exists()) {
                return null;
            }
            return StreamUtils.copyToString(res.getInputStream(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return null;
        }
    }
}
