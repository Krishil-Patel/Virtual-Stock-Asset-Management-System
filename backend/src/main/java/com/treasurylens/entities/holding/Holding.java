package com.treasurylens.entities.holding;

import com.treasurylens.entities.asset.Asset;
import com.treasurylens.entities.portfolio.Portfolio;

import com.treasurylens.entities.base.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Getter
@Setter
@Entity
@Table(
        name = "holdings",
        uniqueConstraints = @UniqueConstraint(name = "uk_holdings_portfolio_asset", columnNames = {"portfolio_id", "asset_id"}),
        indexes = {
                @Index(name = "idx_holdings_portfolio_id", columnList = "portfolio_id"),
                @Index(name = "idx_holdings_asset_id", columnList = "asset_id")
        }
)
public class Holding extends AuditableEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "portfolio_id", nullable = false)
    private Portfolio portfolio;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @Column(name = "quantity", nullable = false, precision = 36, scale = 18)
    private BigDecimal quantity;

    @Column(name = "average_cost", precision = 36, scale = 18)
    private BigDecimal averageCost;

    @Column(name = "current_price", precision = 36, scale = 18)
    private BigDecimal currentPrice;

    @Column(name = "market_value", precision = 36, scale = 18)
    private BigDecimal marketValue;
}
