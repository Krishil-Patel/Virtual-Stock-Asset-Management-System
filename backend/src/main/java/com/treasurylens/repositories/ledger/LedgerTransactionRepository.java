package com.treasurylens.repositories.ledger;

import com.treasurylens.entities.ledger.LedgerTransaction;
import com.treasurylens.enums.transaction.TransactionType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface LedgerTransactionRepository
        extends JpaRepository<LedgerTransaction, Long>, JpaSpecificationExecutor<LedgerTransaction> {

    void deleteByPortfolio_Id(Long portfolioId);

    long countByPortfolio_IdAndTypeIn(Long portfolioId, List<TransactionType> types);

    Optional<LedgerTransaction> findByIdAndPortfolio_User_Id(Long id, Long userId);

    @Query("SELECT COUNT(t) FROM LedgerTransaction t WHERE t.portfolio.user.id = :userId AND t.transactionDate >= :since")
    long countByUserSince(@Param("userId") Long userId, @Param("since") Instant since);
}
