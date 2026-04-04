package com.treasurylens.config.report;

import org.springframework.context.annotation.Condition;
import org.springframework.context.annotation.ConditionContext;
import org.springframework.core.type.AnnotatedTypeMetadata;

/**
 * True when {@code app.reports.s3.bucket} is a non-blank string (enables S3 report storage beans).
 */
public class S3BucketConfiguredCondition implements Condition {

    @Override
    public boolean matches(ConditionContext context, AnnotatedTypeMetadata metadata) {
        String v = context.getEnvironment().getProperty("app.reports.s3.bucket");
        return v != null && !v.trim().isEmpty();
    }
}
