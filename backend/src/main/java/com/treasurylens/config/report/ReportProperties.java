package com.treasurylens.config.report;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.reports")
public class ReportProperties {

    /**
     * Directory where generated report files are stored when S3 is not configured.
     */
    private String storageDir = "./data/reports";

    private final S3 s3 = new S3();

    public String getStorageDir() {
        return storageDir;
    }

    public void setStorageDir(String storageDir) {
        this.storageDir = storageDir;
    }

    public S3 getS3() {
        return s3;
    }

    public static class S3 {

        /** When set, reports are stored in this bucket instead of the local directory. */
        private String bucket = "";

        private String region = "";

        /** Optional key prefix, e.g. {@code treasurylens/reports/}. */
        private String prefix = "";

        private int presignedExpiryMinutes = 15;

        public String getBucket() {
            return bucket;
        }

        public void setBucket(String bucket) {
            this.bucket = bucket;
        }

        public String getRegion() {
            return region;
        }

        public void setRegion(String region) {
            this.region = region;
        }

        public String getPrefix() {
            return prefix;
        }

        public void setPrefix(String prefix) {
            this.prefix = prefix;
        }

        public int getPresignedExpiryMinutes() {
            return presignedExpiryMinutes;
        }

        public void setPresignedExpiryMinutes(int presignedExpiryMinutes) {
            this.presignedExpiryMinutes = presignedExpiryMinutes;
        }
    }
}
