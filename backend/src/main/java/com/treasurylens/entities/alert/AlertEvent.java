package com.treasurylens.entities.alert;

import com.treasurylens.entities.asset.Asset;
import com.treasurylens.entities.portfolio.Portfolio;
import com.treasurylens.entities.user.User;

import com.treasurylens.entities.base.BaseEntity;
import com.treasurylens.enums.alert.AlertEventStatus;
import com.treasurylens.enums.alert.AlertSeverity;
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

import java.time.Instant;

@Getter
@Setter
@Entity
@Table(name = "alert_events", indexes = {
        @Index(name = "idx_alert_events_user_id", columnList = "user_id"),
        @Index(name = "idx_alert_events_portfolio_id", columnList = "portfolio_id"),
        @Index(name = "idx_alert_events_triggered_at", columnList = "triggered_at")
})
public class AlertEvent extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "rule_id")
    private AlertRule rule;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id")
    private Portfolio portfolio;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asset_id")
    private Asset asset;

    @Enumerated(EnumType.STRING)
    @Column(name = "severity", nullable = false, length = 32)
    private AlertSeverity severity;

    @Column(name = "title", nullable = false, length = 512)
    private String title;

    @Column(name = "description", length = 4000)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 32)
    private AlertEventStatus status;

    @Column(name = "triggered_at", nullable = false)
    private Instant triggeredAt;

    @Column(name = "ai_explanation_text", columnDefinition = "TEXT")
    private String aiExplanationText;
}
