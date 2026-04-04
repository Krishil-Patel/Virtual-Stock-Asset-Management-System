package com.treasurylens.controllers.report;

import com.treasurylens.dtos.report.GenerateReportRequest;
import com.treasurylens.dtos.report.ReportPresignedDownloadResponse;
import com.treasurylens.dtos.report.ReportResponse;
import com.treasurylens.enums.report.ReportExportFormat;
import com.treasurylens.enums.report.ReportType;
import com.treasurylens.services.report.ReportService;
import jakarta.validation.Valid;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/reports")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping
    public Page<ReportResponse> list(
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable,
            @RequestParam(required = false) ReportType type,
            @RequestParam(required = false) ReportExportFormat exportFormat) {
        return reportService.listReports(pageable, type, exportFormat);
    }

    @PostMapping("/{reportId}/regenerate")
    public ReportResponse regenerate(@PathVariable Long reportId) {
        return reportService.regenerateReport(reportId);
    }

    @PostMapping("/generate")
    @ResponseStatus(HttpStatus.CREATED)
    public ReportResponse generate(@Valid @RequestBody GenerateReportRequest request) {
        return reportService.generateReport(request);
    }

    @GetMapping("/{reportId}")
    public ReportResponse get(@PathVariable Long reportId) {
        return reportService.getReport(reportId);
    }

    @GetMapping("/{reportId}/download-url")
    public ReportPresignedDownloadResponse presignedDownload(@PathVariable Long reportId) {
        return reportService.presignedDownloadUrl(reportId);
    }

    @GetMapping("/{reportId}/download")
    public ResponseEntity<Resource> download(@PathVariable Long reportId) {
        ReportResponse meta = reportService.getReport(reportId);
        byte[] bytes = reportService.downloadReport(reportId);
        MediaType mediaType =
                meta.exportFormat() == ReportExportFormat.PDF
                        ? MediaType.APPLICATION_PDF
                        : MediaType.parseMediaType("text/csv; charset=UTF-8");
        String ext = meta.exportFormat() == ReportExportFormat.PDF ? "pdf" : "csv";
        String filename = "treasurylens-report-" + reportId + "." + ext;
        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .body(new ByteArrayResource(bytes));
    }
}
