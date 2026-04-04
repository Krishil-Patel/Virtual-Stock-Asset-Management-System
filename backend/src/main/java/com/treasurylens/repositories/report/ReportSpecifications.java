package com.treasurylens.repositories.report;

import com.treasurylens.entities.report.Report;
import com.treasurylens.enums.report.ReportExportFormat;
import com.treasurylens.enums.report.ReportType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;

public final class ReportSpecifications {

    private ReportSpecifications() {}

    public static Specification<Report> forUserWithOptionalFilters(
            Long userId, ReportType type, ReportExportFormat exportFormat) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("user").get("id"), userId));
            if (type != null) {
                predicates.add(cb.equal(root.get("type"), type));
            }
            if (exportFormat != null) {
                predicates.add(cb.equal(root.get("exportFormat"), exportFormat));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }
}
