package com.treasurylens.services.report;

import com.treasurylens.services.ai.AiService;
import com.treasurylens.services.alert.AlertEventService;
import com.treasurylens.services.audit.AuditService;
import com.treasurylens.services.auth.AuthService;
import com.treasurylens.config.report.ReportProperties;
import com.treasurylens.dtos.report.GenerateReportRequest;
import com.treasurylens.dtos.report.ReportPresignedDownloadResponse;
import com.treasurylens.dtos.report.ReportResponse;
import com.treasurylens.entities.asset.Asset;
import com.treasurylens.entities.holding.Holding;
import com.treasurylens.entities.ledger.LedgerTransaction;
import com.treasurylens.entities.portfolio.Portfolio;
import com.treasurylens.entities.report.Report;
import com.treasurylens.entities.user.User;
import com.treasurylens.enums.report.ReportExportFormat;
import com.treasurylens.enums.report.ReportType;
import com.treasurylens.repositories.holding.HoldingRepository;
import com.treasurylens.repositories.ledger.LedgerTransactionRepository;
import com.treasurylens.repositories.report.ReportRepository;
import com.treasurylens.repositories.report.ReportSpecifications;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class ReportService {

    private static final long MAX_RANGE_DAYS = 366;

    private record BuiltReport(
            Instant start,
            Instant end,
            byte[] fileBytes,
            String extension,
            Optional<String> aiSummary,
            int transactionCount) {}

    private final AuthService authService;
    private final LedgerTransactionRepository transactionRepository;
    private final HoldingRepository holdingRepository;
    private final ReportRepository reportRepository;
    private final ReportFileStorage reportFileStorage;
    private final ReportProperties reportProperties;
    private final AuditService auditService;
    private final AiService aiService;

    public ReportService(
            AuthService authService,
            LedgerTransactionRepository transactionRepository,
            HoldingRepository holdingRepository,
            ReportRepository reportRepository,
            ReportFileStorage reportFileStorage,
            ReportProperties reportProperties,
            AuditService auditService,
            AiService aiService) {
        this.authService = authService;
        this.transactionRepository = transactionRepository;
        this.holdingRepository = holdingRepository;
        this.reportRepository = reportRepository;
        this.reportFileStorage = reportFileStorage;
        this.reportProperties = reportProperties;
        this.auditService = auditService;
        this.aiService = aiService;
    }

    @Transactional(readOnly = true)
    public Page<ReportResponse> listReports(Pageable pageable, ReportType type, ReportExportFormat exportFormat) {
        User user = authService.requireCurrentUser();
        boolean filtered = type != null || exportFormat != null;
        if (!filtered) {
            return reportRepository.findByUser_IdOrderByCreatedAtDesc(user.getId(), pageable).map(this::toResponse);
        }
        Specification<Report> spec = ReportSpecifications.forUserWithOptionalFilters(user.getId(), type, exportFormat);
        return reportRepository.findAll(spec, pageable).map(this::toResponse);
    }

    @Transactional(readOnly = true)
    public ReportResponse getReport(Long reportId) {
        User user = authService.requireCurrentUser();
        Report r =
                reportRepository
                        .findByIdAndUser_Id(reportId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found"));
        return toResponse(r);
    }

    @Transactional(readOnly = true)
    public byte[] downloadReport(Long reportId) {
        User user = authService.requireCurrentUser();
        Report r =
                reportRepository
                        .findByIdAndUser_Id(reportId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found"));
        if (r.getFileUrl() == null || r.getFileUrl().isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Report has no file");
        }
        return reportFileStorage.load(r.getFileUrl());
    }

    @Transactional(readOnly = true)
    public ReportPresignedDownloadResponse presignedDownloadUrl(Long reportId) {
        User user = authService.requireCurrentUser();
        Report r =
                reportRepository
                        .findByIdAndUser_Id(reportId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found"));
        if (r.getFileUrl() == null || r.getFileUrl().isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Report has no file");
        }
        if (!reportFileStorage.supportsPresignedDownloads()) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_IMPLEMENTED,
                    "Presigned report URLs require S3 storage (set REPORT_BUCKET_NAME)");
        }
        int mins = reportProperties.getS3().getPresignedExpiryMinutes();
        mins = Math.max(1, Math.min(mins, 60));
        Duration ttl = Duration.ofMinutes(mins);
        String url = reportFileStorage.presignedGetUrl(r.getFileUrl(), ttl);
        return new ReportPresignedDownloadResponse(url, Instant.now().plus(ttl));
    }

    @Transactional
    public ReportResponse generateReport(GenerateReportRequest request) {
        User user = authService.requireCurrentUser();
        ReportExportFormat exportFormat =
                request.exportFormat() != null ? request.exportFormat() : ReportExportFormat.CSV;
        GenerateReportRequest normalized =
                new GenerateReportRequest(
                        request.type(),
                        request.dateRangeStart(),
                        request.dateRangeEnd(),
                        exportFormat,
                        request.includeAiCommentary());
        BuiltReport built = computeBuiltReport(user, normalized);

        Report report = new Report();
        report.setUser(user);
        report.setType(normalized.type());
        report.setDateRangeStart(built.start());
        report.setDateRangeEnd(built.end());
        report.setExportFormat(exportFormat);
        report.setSummaryText(built.aiSummary().orElse(null));
        report = reportRepository.save(report);

        String storageKey =
                reportFileStorage.save(user.getId(), report.getId(), built.extension(), built.fileBytes());
        report.setFileUrl(storageKey);
        report = reportRepository.save(report);

        Map<String, Object> auditMeta = new LinkedHashMap<>();
        auditMeta.put("reportType", normalized.type().name());
        auditMeta.put("exportFormat", exportFormat.name());
        auditMeta.put("transactionCount", built.transactionCount());
        auditMeta.put("dateRangeStart", built.start().toString());
        auditMeta.put("dateRangeEnd", built.end().toString());
        auditMeta.put("aiCommentary", normalized.includeAiCommentary());
        auditService.recordReportGenerated(user, report.getId(), auditMeta);

        return toResponse(report);
    }

    @Transactional
    public ReportResponse regenerateReport(Long reportId) {
        User user = authService.requireCurrentUser();
        Report report =
                reportRepository
                        .findByIdAndUser_Id(reportId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found"));

        boolean includeAi =
                report.getSummaryText() != null && !report.getSummaryText().isBlank();
        ReportExportFormat fmt =
                report.getExportFormat() != null ? report.getExportFormat() : ReportExportFormat.CSV;
        GenerateReportRequest request =
                new GenerateReportRequest(
                        report.getType(),
                        report.getDateRangeStart(),
                        report.getDateRangeEnd(),
                        fmt,
                        includeAi);

        BuiltReport built = computeBuiltReport(user, request);

        report.setSummaryText(built.aiSummary().orElse(null));
        String storageKey =
                reportFileStorage.save(user.getId(), report.getId(), built.extension(), built.fileBytes());
        report.setFileUrl(storageKey);
        report = reportRepository.save(report);

        Map<String, Object> auditMeta = new LinkedHashMap<>();
        auditMeta.put("reportType", report.getType().name());
        auditMeta.put("exportFormat", fmt.name());
        auditMeta.put("transactionCount", built.transactionCount());
        auditMeta.put("dateRangeStart", report.getDateRangeStart().toString());
        auditMeta.put("dateRangeEnd", report.getDateRangeEnd().toString());
        auditMeta.put("aiCommentary", includeAi);
        auditService.recordReportRegenerated(user, report.getId(), auditMeta);

        return toResponse(report);
    }

    private BuiltReport computeBuiltReport(User user, GenerateReportRequest request) {
        ReportExportFormat exportFormat =
                request.exportFormat() != null ? request.exportFormat() : ReportExportFormat.CSV;
        Instant[] range = resolveDateRange(request);
        Instant start = range[0];
        Instant end = range[1];
        validateRange(start, end);

        List<LedgerTransaction> txs =
                transactionRepository.findAll(
                        ownedBetween(user.getId(), start, end), Sort.by(Sort.Direction.ASC, "transactionDate"));

        String csvBody = buildCsv(txs);
        Optional<String> aiSummary = Optional.empty();
        if (request.includeAiCommentary()) {
            aiSummary = aiService.tryReportNarrative(user, buildAiContext(user, request.type(), start, end, txs));
        }
        String csvWithPreamble =
                buildCsvWithPreamble(request.type(), start, end, txs.size(), aiSummary.orElse(null), csvBody);
        byte[] fileBytes;
        String extension;
        if (exportFormat == ReportExportFormat.PDF) {
            fileBytes = buildPdf(request.type(), start, end, txs, aiSummary.orElse(null));
            extension = "pdf";
        } else {
            fileBytes = csvWithPreamble.getBytes(StandardCharsets.UTF_8);
            extension = "csv";
        }
        return new BuiltReport(start, end, fileBytes, extension, aiSummary, txs.size());
    }

    private Instant[] resolveDateRange(GenerateReportRequest request) {
        Instant end = request.dateRangeEnd() != null ? request.dateRangeEnd() : Instant.now();
        if (request.type() == ReportType.CUSTOM) {
            if (request.dateRangeStart() == null || request.dateRangeEnd() == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "CUSTOM reports require both dateRangeStart and dateRangeEnd");
            }
            return new Instant[] {request.dateRangeStart(), request.dateRangeEnd()};
        }
        Instant start =
                request.dateRangeStart() != null
                        ? request.dateRangeStart()
                        : (request.type() == ReportType.DAILY
                                ? end.minus(1, ChronoUnit.DAYS)
                                : end.minus(7, ChronoUnit.DAYS));
        return new Instant[] {start, end};
    }

    private void validateRange(Instant start, Instant end) {
        if (start.isAfter(end)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "dateRangeStart must be before dateRangeEnd");
        }
        long days = ChronoUnit.DAYS.between(start, end);
        if (days > MAX_RANGE_DAYS) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Date range must not exceed " + MAX_RANGE_DAYS + " days");
        }
    }

    private static Specification<LedgerTransaction> ownedBetween(Long userId, Instant from, Instant to) {
        return (root, query, cb) -> {
            Join<LedgerTransaction, Portfolio> portfolio = root.join("portfolio");
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(portfolio.get("user").get("id"), userId));
            predicates.add(cb.greaterThanOrEqualTo(root.get("transactionDate"), from));
            predicates.add(cb.lessThanOrEqualTo(root.get("transactionDate"), to));
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private String buildCsv(List<LedgerTransaction> txs) {
        StringBuilder sb = new StringBuilder();
        sb.append("transaction_id,portfolio_id,portfolio_name,symbol,asset_name,type,quantity,unit_price,fee,total_amount,transaction_date,notes,source\n");
        for (LedgerTransaction tx : txs) {
            Portfolio p = tx.getPortfolio();
            Asset a = tx.getAsset();
            sb.append(tx.getId())
                    .append(',')
                    .append(p.getId())
                    .append(',')
                    .append(csvEscape(p.getName()))
                    .append(',')
                    .append(csvEscape(a.getSymbol()))
                    .append(',')
                    .append(csvEscape(a.getName()))
                    .append(',')
                    .append(tx.getType().name())
                    .append(',')
                    .append(tx.getQuantity())
                    .append(',')
                    .append(tx.getUnitPrice() != null ? tx.getUnitPrice().toPlainString() : "")
                    .append(',')
                    .append(tx.getFee() != null ? tx.getFee().toPlainString() : "")
                    .append(',')
                    .append(tx.getTotalAmount().toPlainString())
                    .append(',')
                    .append(tx.getTransactionDate().toString())
                    .append(',')
                    .append(csvEscape(tx.getNotes()))
                    .append(',')
                    .append(csvEscape(tx.getSource()))
                    .append('\n');
        }
        return sb.toString();
    }

    private static String buildCsvWithPreamble(
            ReportType type,
            Instant start,
            Instant end,
            int txCount,
            String aiSummary,
            String csvBody) {
        StringBuilder sb = new StringBuilder();
        sb.append("# TreasuryLens report\n");
        sb.append("# type: ").append(type.name()).append('\n');
        sb.append("# period_start: ").append(start).append('\n');
        sb.append("# period_end: ").append(end).append('\n');
        sb.append("# transaction_count: ").append(txCount).append('\n');
        sb.append("# disclaimer: Generated summary; verify before financial action.\n");
        if (aiSummary != null && !aiSummary.isBlank()) {
            for (String line : aiSummary.split("\\R")) {
                sb.append("# ai: ").append(line.replace("\n", " ")).append('\n');
            }
        }
        sb.append('\n');
        sb.append(csvBody);
        return sb.toString();
    }

    private byte[] buildPdf(
            ReportType type, Instant start, Instant end, List<LedgerTransaction> txs, String aiSummary) {
        try {
            return ReportPdfRenderer.render(
                    type, start, end, txs, aiSummary, AlertEventService.DISCLAIMER);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to build PDF", e);
        }
    }

    private Map<String, Object> buildAiContext(
            User user, ReportType reportType, Instant start, Instant end, List<LedgerTransaction> txs) {
        List<Holding> holdings = holdingRepository.findByPortfolio_User_Id(user.getId());
        Map<String, Object> root = new LinkedHashMap<>();
        root.put("reportType", reportType.name());
        root.put("dateRangeStart", start.toString());
        root.put("dateRangeEnd", end.toString());
        root.put("transactionCount", txs.size());
        BigDecimal txVolume =
                txs.stream()
                        .map(LedgerTransaction::getTotalAmount)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);
        root.put("totalNotionalVolume", txVolume.toPlainString());
        List<Map<String, Object>> holdingRows = new ArrayList<>();
        for (Holding h : holdings) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("symbol", h.getAsset().getSymbol());
            row.put("quantity", h.getQuantity().toPlainString());
            row.put("marketValue", h.getMarketValue() != null ? h.getMarketValue().toPlainString() : null);
            holdingRows.add(row);
        }
        root.put("currentHoldings", holdingRows);
        List<Map<String, Object>> txBrief = new ArrayList<>();
        int cap = Math.min(txs.size(), 50);
        for (int i = 0; i < cap; i++) {
            LedgerTransaction tx = txs.get(i);
            Map<String, Object> t = new LinkedHashMap<>();
            t.put("type", tx.getType().name());
            t.put("symbol", tx.getAsset().getSymbol());
            t.put("totalAmount", tx.getTotalAmount().toPlainString());
            t.put("date", tx.getTransactionDate().toString());
            txBrief.add(t);
        }
        root.put("transactionsSample", txBrief);
        return root;
    }

    private static String csvEscape(String s) {
        if (s == null) {
            return "";
        }
        String v = s.replace("\r\n", " ").replace("\n", " ").replace("\r", " ");
        if (v.contains(",") || v.contains("\"")) {
            return "\"" + v.replace("\"", "\"\"") + "\"";
        }
        return v;
    }

    private ReportResponse toResponse(Report r) {
        return new ReportResponse(
                r.getId(),
                r.getType(),
                r.getDateRangeStart(),
                r.getDateRangeEnd(),
                r.getExportFormat(),
                r.getSummaryText(),
                r.getFileUrl(),
                r.getCreatedAt());
    }
}
