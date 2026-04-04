package com.treasurylens.repositories.asset;

import com.treasurylens.entities.asset.PriceSnapshot;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface PriceSnapshotRepository extends JpaRepository<PriceSnapshot, Long> {

    /** Latest snapshot with timestamp &lt;= {@code t} (for historical valuation). */
    @Query(
            "SELECT p FROM PriceSnapshot p WHERE p.asset.id = :assetId AND p.timestamp <= :t ORDER BY p.timestamp"
                    + " DESC")
    List<PriceSnapshot> findAsOf(@Param("assetId") Long assetId, @Param("t") Instant t, Pageable pageable);

    Optional<PriceSnapshot> findTopByAsset_IdOrderByTimestampDesc(Long assetId);

    List<PriceSnapshot> findByAsset_IdAndTimestampGreaterThanEqualOrderByTimestampAsc(
            Long assetId, Instant from);
}
