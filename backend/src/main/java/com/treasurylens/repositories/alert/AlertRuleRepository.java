package com.treasurylens.repositories.alert;

import com.treasurylens.entities.alert.AlertRule;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AlertRuleRepository extends JpaRepository<AlertRule, Long> {

    List<AlertRule> findByUserId(Long userId);

    List<AlertRule> findByUserIdAndEnabledTrue(Long userId);
}
