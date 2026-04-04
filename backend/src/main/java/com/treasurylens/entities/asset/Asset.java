package com.treasurylens.entities.asset;

import com.treasurylens.entities.base.AuditableEntity;
import com.treasurylens.enums.asset.AssetType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "assets", indexes = {
        @Index(name = "idx_assets_symbol", columnList = "symbol", unique = true)
})
public class Asset extends AuditableEntity {

    @Column(name = "symbol", nullable = false, unique = true, length = 64)
    private String symbol;

    @Column(name = "name", nullable = false, length = 512)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 32)
    private AssetType type;

    @Column(name = "source_provider", length = 128)
    private String sourceProvider;

    @Column(name = "external_id", length = 256)
    private String externalId;

    @Column(name = "active", nullable = false)
    private boolean active = true;
}
