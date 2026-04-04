package com.treasurylens.dtos.report;

import com.treasurylens.enums.report.ReportExportFormat;
import com.treasurylens.enums.report.ReportType;

import java.time.Instant;

public record ReportResponse(
        Long id,
        ReportType type,
        Instant dateRangeStart,
        Instant dateRangeEnd,
        ReportExportFormat exportFormat,
        String summaryText,
        String fileKey,
        Instant createdAt) {}
