package com.treasurylens.repositories.audit;

import com.treasurylens.entities.audit.AuditEvent;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditEventRepository extends JpaRepository<AuditEvent, Long> {

    @EntityGraph(attributePaths = "user")
    Page<AuditEvent> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
