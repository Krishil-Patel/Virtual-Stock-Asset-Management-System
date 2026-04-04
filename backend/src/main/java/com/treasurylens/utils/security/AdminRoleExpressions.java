package com.treasurylens.utils.security;

/**
 * SpEL fragments for {@link org.springframework.security.access.prepost.PreAuthorize}.
 */
public final class AdminRoleExpressions {

    /** Read-only admin APIs (settings snapshot, prompts, audit trail). */
    public static final String READ =
            "hasAnyRole('ADMIN', 'AUDITOR', 'ANALYST')";

    public static final String WRITE_ADMIN = "hasRole('ADMIN')";

    /** On-demand market price sync (scheduled jobs run with system privileges separately). */
    public static final String MARKET_REFRESH = "hasAnyRole('ADMIN', 'ANALYST')";

    private AdminRoleExpressions() {}
}
