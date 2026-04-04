package com.treasurylens.config.ai;

import com.treasurylens.entities.settings.PromptTemplate;
import com.treasurylens.repositories.settings.PromptTemplateRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StreamUtils;

import java.nio.charset.StandardCharsets;
import java.util.Map;

/**
 * Copies classpath prompts into {@code prompt_templates} on first local boot so admin APIs have rows to edit.
 */
@Component
@Profile("local")
public class PromptTemplateLocalSeed implements ApplicationRunner {

    private static final Map<String, String> SEED =
            Map.of(
                    "dashboard-summary", "Dashboard AI summary",
                    "alert-explanation", "Alert explanation",
                    "copilot-general", "Copilot (general)",
                    "concentration-risk", "Concentration risk",
                    "weekly-report-summary", "Weekly / report narrative");

    private final PromptTemplateRepository promptTemplateRepository;

    public PromptTemplateLocalSeed(PromptTemplateRepository promptTemplateRepository) {
        this.promptTemplateRepository = promptTemplateRepository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        if (promptTemplateRepository.count() > 0) {
            return;
        }
        for (Map.Entry<String, String> e : SEED.entrySet()) {
            String path = "prompts/" + e.getKey() + ".txt";
            ClassPathResource res = new ClassPathResource(path);
            if (!res.exists()) {
                continue;
            }
            String body = StreamUtils.copyToString(res.getInputStream(), StandardCharsets.UTF_8);
            PromptTemplate t = new PromptTemplate();
            t.setTemplateKey(e.getKey());
            t.setDisplayName(e.getValue());
            t.setBody(body);
            t.setActive(true);
            promptTemplateRepository.save(t);
        }
    }
}
