package com.treasurylens.dtos.report;

import com.treasurylens.enums.report.ReportExportFormat;
import com.treasurylens.enums.report.ReportType;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;

public record GenerateReportRequest(
        @NotNull ReportType type,
        Instant dateRangeStart,
        Instant dateRangeEnd,
        /** Defaults to CSV when omitted. */
        ReportExportFormat exportFormat,
        boolean includeAiCommentary) {}
