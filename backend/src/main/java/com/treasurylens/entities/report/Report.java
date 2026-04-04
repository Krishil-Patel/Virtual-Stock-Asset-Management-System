package com.treasurylens.entities.report;

import com.treasurylens.entities.user.User;

import com.treasurylens.entities.base.AuditableEntity;
import com.treasurylens.enums.report.ReportExportFormat;
import com.treasurylens.enums.report.ReportType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Getter
@Setter
@Entity
@Table(name = "reports", indexes = @Index(name = "idx_reports_user_id", columnList = "user_id"))
public class Report extends AuditableEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 32)
    private ReportType type;

    @Column(name = "date_range_start", nullable = false)
    private Instant dateRangeStart;

    @Column(name = "date_range_end", nullable = false)
    private Instant dateRangeEnd;

    @Column(name = "file_url", length = 2048)
    private String fileUrl;

    @Column(name = "summary_text", columnDefinition = "TEXT")
    private String summaryText;

    @Enumerated(EnumType.STRING)
    @Column(name = "export_format", length = 16)
    private ReportExportFormat exportFormat;
}
