package com.treasurylens.repositories.settings;

import com.treasurylens.entities.settings.PromptTemplate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PromptTemplateRepository extends JpaRepository<PromptTemplate, Long> {

    Optional<PromptTemplate> findByTemplateKey(String templateKey);

    Optional<PromptTemplate> findByTemplateKeyAndActiveTrue(String templateKey);

    List<PromptTemplate> findByActiveTrueOrderByTemplateKeyAsc();
}
