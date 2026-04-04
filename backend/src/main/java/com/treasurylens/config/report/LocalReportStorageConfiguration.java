package com.treasurylens.config.report;

import com.treasurylens.services.report.LocalReportFileStorage;
import com.treasurylens.services.report.ReportFileStorage;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class LocalReportStorageConfiguration {

    @Bean
    @ConditionalOnMissingBean(ReportFileStorage.class)
    public ReportFileStorage localReportFileStorage(ReportProperties properties) {
        return new LocalReportFileStorage(properties);
    }
}
