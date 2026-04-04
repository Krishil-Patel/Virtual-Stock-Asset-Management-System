package com.treasurylens.repositories.asset;

import com.treasurylens.entities.asset.Asset;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AssetRepository extends JpaRepository<Asset, Long> {

    Optional<Asset> findBySymbolIgnoreCase(String symbol);
}
