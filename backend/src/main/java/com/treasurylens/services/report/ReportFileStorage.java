package com.treasurylens.services.report;

import java.time.Duration;

public interface ReportFileStorage {

    /**
     * Persists bytes and returns an opaque storage key stored in {@link com.treasurylens.entities.report.Report#setFileUrl}.
     */
    String save(long userId, long reportId, String extension, byte[] content);

    byte[] load(String storageKey);

    /** When {@code true}, {@link #presignedGetUrl} is supported. */
    default boolean supportsPresignedDownloads() {
        return false;
    }

    default String presignedGetUrl(String storageKey, Duration ttl) {
        throw new UnsupportedOperationException("Presigned URLs are not configured for this storage backend");
    }
}
