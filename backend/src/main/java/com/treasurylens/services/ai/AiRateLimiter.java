package com.treasurylens.services.ai;

import com.treasurylens.config.ai.GeminiProperties;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class AiRateLimiter {

    private final GeminiProperties properties;
    private final ConcurrentHashMap<Long, DayCount> counts = new ConcurrentHashMap<>();

    public AiRateLimiter(GeminiProperties properties) {
        this.properties = properties;
    }

    public void checkAndIncrement(long userId) {
        int max = properties.getMaxRequestsPerUserPerDay();
        if (max <= 0) {
            return;
        }
        DayCount dc = counts.computeIfAbsent(userId, k -> new DayCount());
        synchronized (dc) {
            LocalDate today = LocalDate.now();
            if (dc.day == null || !dc.day.equals(today)) {
                dc.day = today;
                dc.n = 0;
            }
            if (dc.n >= max) {
                throw new ResponseStatusException(
                        HttpStatus.TOO_MANY_REQUESTS, "Daily AI request limit reached");
            }
            dc.n++;
        }
    }

    private static final class DayCount {
        LocalDate day;
        int n;
    }
}
