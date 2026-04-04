package com.treasurylens.repositories.alert;

import com.treasurylens.entities.alert.AlertEvent;
import com.treasurylens.enums.alert.AlertEventStatus;
import com.treasurylens.enums.alert.AlertRuleType;
import com.treasurylens.enums.alert.AlertSeverity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface AlertEventRepository extends JpaRepository<AlertEvent, Long> {

    void deleteByPortfolio_Id(Long portfolioId);

    List<AlertEvent> findByUserId(Long userId);

    Page<AlertEvent> findByUserIdOrderByTriggeredAtDesc(Long userId, Pageable pageable);

    Page<AlertEvent> findByUserIdAndStatusOrderByTriggeredAtDesc(
            Long userId, AlertEventStatus status, Pageable pageable);

    Optional<AlertEvent> findByIdAndUser_Id(Long id, Long userId);

    @Modifying
    @Query("DELETE FROM AlertEvent e WHERE e.rule.id = :ruleId")
    void deleteByRule_Id(@Param("ruleId") Long ruleId);

    @Query(
            """
            SELECT e FROM AlertEvent e
            LEFT JOIN e.rule r
            WHERE e.user.id = :userId
              AND (:status IS NULL OR e.status = :status)
              AND (:severity IS NULL OR e.severity = :severity)
              AND (:ruleType IS NULL OR (r IS NOT NULL AND r.ruleType = :ruleType))
            """)
    Page<AlertEvent> searchWithFilters(
            @Param("userId") Long userId,
            @Param("status") AlertEventStatus status,
            @Param("severity") AlertSeverity severity,
            @Param("ruleType") AlertRuleType ruleType,
            Pageable pageable);
}
