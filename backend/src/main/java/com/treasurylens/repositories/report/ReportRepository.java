package com.treasurylens.repositories.report;

import com.treasurylens.entities.report.Report;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.Optional;

public interface ReportRepository extends JpaRepository<Report, Long>, JpaSpecificationExecutor<Report> {

    Page<Report> findByUser_IdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    Optional<Report> findByIdAndUser_Id(Long id, Long userId);
}
