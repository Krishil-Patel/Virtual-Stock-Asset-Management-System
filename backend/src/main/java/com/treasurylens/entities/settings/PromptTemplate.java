package com.treasurylens.entities.settings;

import com.treasurylens.entities.base.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "prompt_templates")
public class PromptTemplate extends AuditableEntity {

    @Column(name = "template_key", nullable = false, unique = true, length = 128)
    private String templateKey;

    @Column(name = "display_name", nullable = false, length = 255)
    private String displayName;

    @Column(name = "body", nullable = false, columnDefinition = "TEXT")
    private String body;

    @Column(name = "active", nullable = false)
    private boolean active = true;
}
