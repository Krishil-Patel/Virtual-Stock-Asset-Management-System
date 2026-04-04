package com.treasurylens;

import com.treasurylens.config.app.DotenvLoader;
import com.treasurylens.config.ai.GeminiProperties;
import com.treasurylens.config.marketdata.MarketDataProperties;
import com.treasurylens.config.report.ReportProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
@EnableConfigurationProperties({MarketDataProperties.class, GeminiProperties.class, ReportProperties.class})
public class TreasuryLensApplication {

    public static void main(String[] args) {
        DotenvLoader.load();
        SpringApplication.run(TreasuryLensApplication.class, args);
    }
}
