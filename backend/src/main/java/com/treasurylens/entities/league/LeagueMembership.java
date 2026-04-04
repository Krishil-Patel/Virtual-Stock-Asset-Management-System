package com.treasurylens.entities.league;

import com.treasurylens.entities.base.AuditableEntity;
import com.treasurylens.entities.portfolio.Portfolio;
import com.treasurylens.entities.user.User;
import com.treasurylens.enums.league.LeagueMembershipRole;
import com.treasurylens.enums.league.LeagueMembershipStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

@Getter
@Setter
@Entity
@Table(
        name = "league_memberships",
        uniqueConstraints = {
            @UniqueConstraint(name = "uk_league_memberships_league_user", columnNames = {"league_id", "user_id"})
        },
        indexes = {
            @Index(name = "idx_league_memberships_league_id", columnList = "league_id"),
            @Index(name = "idx_league_memberships_user_id", columnList = "user_id")
        })
public class LeagueMembership extends AuditableEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "league_id", nullable = false)
    private League league;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "portfolio_id", nullable = false, unique = true)
    private Portfolio portfolio;

    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false, length = 32)
    private LeagueMembershipRole role;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 32)
    private LeagueMembershipStatus status;

    @Column(name = "baseline_value", nullable = false, precision = 36, scale = 18)
    private BigDecimal baselineValue;

    @Column(name = "joined_at", nullable = false)
    private Instant joinedAt;

    /** Optional public name for this league only (leaderboard / activity). */
    @Column(name = "display_name", length = 64)
    private String displayName;
}
