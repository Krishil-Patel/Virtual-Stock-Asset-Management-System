package com.treasurylens.entities.league;

import com.treasurylens.entities.base.AuditableEntity;
import com.treasurylens.entities.user.User;
import com.treasurylens.enums.league.LeagueActivityType;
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

import java.math.BigDecimal;

@Getter
@Setter
@Entity
@Table(
        name = "league_activity_events",
        indexes = {
            @Index(name = "idx_lae_league_id", columnList = "league_id"),
            @Index(name = "idx_lae_created_at", columnList = "created_at")
        })
public class LeagueActivityEvent extends AuditableEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "league_id", nullable = false)
    private League league;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "actor_user_id", nullable = false)
    private User actor;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", nullable = false, length = 32)
    private LeagueActivityType eventType;

    @Column(name = "symbol", length = 64)
    private String symbol;

    @Column(name = "quantity", precision = 36, scale = 18)
    private BigDecimal quantity;

    @Column(name = "total_amount", precision = 36, scale = 18)
    private BigDecimal totalAmount;

    @Column(name = "ledger_transaction_id")
    private Long ledgerTransactionId;
}
