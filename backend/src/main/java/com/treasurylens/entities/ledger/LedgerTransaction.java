package com.treasurylens.entities.ledger;

import com.treasurylens.entities.asset.Asset;
import com.treasurylens.entities.portfolio.Portfolio;

import com.treasurylens.entities.base.AuditableEntity;
import com.treasurylens.enums.transaction.TransactionType;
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
import java.time.Instant;

@Getter
@Setter
@Entity
@Table(name = "ledger_transactions", indexes = {
        @Index(name = "idx_ledger_tx_portfolio_id", columnList = "portfolio_id"),
        @Index(name = "idx_ledger_tx_asset_id", columnList = "asset_id"),
        @Index(name = "idx_ledger_tx_transaction_date", columnList = "transaction_date")
})
public class LedgerTransaction extends AuditableEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "portfolio_id", nullable = false)
    private Portfolio portfolio;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 32)
    private TransactionType type;

    @Column(name = "quantity", nullable = false, precision = 36, scale = 18)
    private BigDecimal quantity;

    @Column(name = "unit_price", precision = 36, scale = 18)
    private BigDecimal unitPrice;

    @Column(name = "fee", precision = 36, scale = 18)
    private BigDecimal fee;

    @Column(name = "total_amount", nullable = false, precision = 36, scale = 18)
    private BigDecimal totalAmount;

    @Column(name = "transaction_date", nullable = false)
    private Instant transactionDate;

    @Column(name = "notes", length = 4000)
    private String notes;

    @Column(name = "source", length = 64)
    private String source;
}
