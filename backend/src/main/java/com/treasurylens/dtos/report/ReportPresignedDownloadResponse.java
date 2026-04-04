package com.treasurylens.dtos.report;

import java.time.Instant;

public record ReportPresignedDownloadResponse(String url, Instant expiresAt) {}
