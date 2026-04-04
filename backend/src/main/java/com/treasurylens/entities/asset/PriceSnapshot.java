package com.treasurylens.entities.asset;

import com.treasurylens.entities.base.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
@Table(name = "price_snapshots", indexes = {
        @Index(name = "idx_price_snapshots_asset_time", columnList = "asset_id, timestamp")
})
public class PriceSnapshot extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @Column(name = "price", nullable = false, precision = 36, scale = 18)
    private BigDecimal price;

    @Column(name = "timestamp", nullable = false)
    private Instant timestamp;

    @Column(name = "source_provider", length = 128)
    private String sourceProvider;
}
