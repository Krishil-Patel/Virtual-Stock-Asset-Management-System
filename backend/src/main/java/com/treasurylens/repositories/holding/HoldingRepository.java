package com.treasurylens.repositories.holding;

import com.treasurylens.entities.holding.Holding;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface HoldingRepository extends JpaRepository<Holding, Long> {

    List<Holding> findByPortfolioId(Long portfolioId);

    List<Holding> findByPortfolio_User_Id(Long userId);

    /** Holdings in non-fantasy portfolios only (excludes league virtual portfolios). */
    List<Holding> findByPortfolio_User_IdAndPortfolio_LeagueIsNull(Long userId);

    List<Holding> findByAsset_Id(Long assetId);

    @Query("SELECT DISTINCT h.asset.id FROM Holding h")
    List<Long> findDistinctAssetIdsReferenced();

    @Query("SELECT DISTINCT h.portfolio.user.id FROM Holding h")
    List<Long> findDistinctUserIdsWithHoldings();

    Optional<Holding> findByIdAndPortfolio_User_Id(Long holdingId, Long userId);

    Optional<Holding> findByPortfolioIdAndAsset_Id(Long portfolioId, Long assetId);

    void deleteByPortfolio_Id(Long portfolioId);
}
