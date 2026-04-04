package com.treasurylens.entities.portfolio;

import com.treasurylens.entities.league.League;
import com.treasurylens.entities.user.User;

import com.treasurylens.entities.base.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
@Table(
        name = "portfolios",
        indexes = {
            @Index(name = "idx_portfolios_user_id", columnList = "user_id"),
            @Index(name = "idx_portfolios_league_id", columnList = "league_id")
        })
public class Portfolio extends AuditableEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "league_id")
    private League league;

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Column(name = "base_currency", nullable = false, length = 8)
    private String baseCurrency;

    @Column(name = "description", length = 2000)
    private String description;
}
