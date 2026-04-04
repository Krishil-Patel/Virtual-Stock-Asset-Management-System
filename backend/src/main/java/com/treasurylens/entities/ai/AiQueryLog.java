package com.treasurylens.entities.ai;

import com.treasurylens.entities.user.User;

import com.treasurylens.entities.base.AuditableEntity;
import com.treasurylens.enums.ai.AiQueryStatus;
import com.treasurylens.enums.ai.AiQueryType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "ai_query_logs", indexes = @Index(name = "idx_ai_query_logs_user_id", columnList = "user_id"))
public class AiQueryLog extends AuditableEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "query_type", nullable = false, length = 64)
    private AiQueryType queryType;

    @Column(name = "user_prompt", nullable = false, columnDefinition = "TEXT")
    private String userPrompt;

    @Column(name = "normalized_intent", length = 128)
    private String normalizedIntent;

    @Column(name = "request_payload_hash", length = 128)
    private String requestPayloadHash;

    @Column(name = "model_name", length = 128)
    private String modelName;

    @Column(name = "response_text", columnDefinition = "TEXT")
    private String responseText;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 32)
    private AiQueryStatus status;
}
