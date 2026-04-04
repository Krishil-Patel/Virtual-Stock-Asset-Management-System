package com.treasurylens.services.report;

import com.treasurylens.config.report.ReportProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.s3.presigner.model.PresignedGetObjectRequest;

import java.time.Duration;

public class S3ReportFileStorage implements ReportFileStorage {

    private static final Logger log = LoggerFactory.getLogger(S3ReportFileStorage.class);

    private final S3Client s3Client;
    private final S3Presigner s3Presigner;
    private final ReportProperties properties;

    public S3ReportFileStorage(S3Client s3Client, S3Presigner s3Presigner, ReportProperties properties) {
        this.s3Client = s3Client;
        this.s3Presigner = s3Presigner;
        this.properties = properties;
    }

    @Override
    public String save(long userId, long reportId, String extension, byte[] content) {
        String ext = extension.startsWith(".") ? extension.substring(1) : extension;
        String key = userId + "/" + reportId + "." + ext;
        String bucket = properties.getS3().getBucket().trim();
        String objectKey = toObjectKey(key);
        String contentType = "pdf".equalsIgnoreCase(ext) ? "application/pdf" : "text/csv; charset=UTF-8";
        try {
            s3Client.putObject(
                    PutObjectRequest.builder()
                            .bucket(bucket)
                            .key(objectKey)
                            .contentType(contentType)
                            .build(),
                    RequestBody.fromBytes(content));
        } catch (S3Exception e) {
            log.error("S3 putObject failed: {}", e.awsErrorDetails() != null ? e.awsErrorDetails().errorMessage() : e.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Failed to store report in S3", e);
        }
        return key;
    }

    @Override
    public byte[] load(String storageKey) {
        String bucket = properties.getS3().getBucket().trim();
        String objectKey = toObjectKey(storageKey);
        try {
            return s3Client
                    .getObjectAsBytes(
                            GetObjectRequest.builder().bucket(bucket).key(objectKey).build())
                    .asByteArray();
        } catch (S3Exception e) {
            if (e.statusCode() == 404) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Report file not found");
            }
            log.error("S3 getObject failed: {}", e.awsErrorDetails() != null ? e.awsErrorDetails().errorMessage() : e.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Failed to read report from S3", e);
        }
    }

    @Override
    public boolean supportsPresignedDownloads() {
        return true;
    }

    @Override
    public String presignedGetUrl(String storageKey, Duration ttl) {
        String bucket = properties.getS3().getBucket().trim();
        String objectKey = toObjectKey(storageKey);
        GetObjectRequest get =
                GetObjectRequest.builder().bucket(bucket).key(objectKey).build();
        GetObjectPresignRequest presign =
                GetObjectPresignRequest.builder().signatureDuration(ttl).getObjectRequest(get).build();
        PresignedGetObjectRequest presigned = s3Presigner.presignGetObject(presign);
        return presigned.url().toString();
    }

    private String toObjectKey(String storageKey) {
        String p = properties.getS3().getPrefix();
        if (p == null || p.isBlank()) {
            return storageKey;
        }
        p = p.trim();
        if (!p.endsWith("/")) {
            p = p + "/";
        }
        return p + storageKey;
    }
}
