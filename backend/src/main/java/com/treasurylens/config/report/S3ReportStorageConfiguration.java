package com.treasurylens.config.report;

import com.treasurylens.services.report.ReportFileStorage;
import com.treasurylens.services.report.S3ReportFileStorage;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Conditional;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

@Configuration
@Conditional(S3BucketConfiguredCondition.class)
public class S3ReportStorageConfiguration {

    @Bean(destroyMethod = "close")
    public S3Client treasuryLensReportS3Client(ReportProperties props) {
        return S3Client.builder().region(Region.of(resolveRegion(props))).build();
    }

    @Bean(destroyMethod = "close")
    public S3Presigner treasuryLensReportS3Presigner(ReportProperties props) {
        return S3Presigner.builder().region(Region.of(resolveRegion(props))).build();
    }

    @Bean
    public ReportFileStorage s3ReportFileStorage(
            S3Client s3Client, S3Presigner s3Presigner, ReportProperties props) {
        return new S3ReportFileStorage(s3Client, s3Presigner, props);
    }

    private static String resolveRegion(ReportProperties props) {
        String r = props.getS3().getRegion();
        if (r != null && !r.trim().isEmpty()) {
            return r.trim();
        }
        return "us-east-1";
    }
}
