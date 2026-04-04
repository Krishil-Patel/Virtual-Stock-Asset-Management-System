package com.treasurylens.config.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Simple per-client throttle for {@code POST /api/v1/auth/register} when dev registration is enabled.
 */
@Component
@ConditionalOnProperty(name = "app.security.dev-auth-enabled", havingValue = "true")
public class DevRegistrationRateLimiter {

    private static final int MAX_ATTEMPTS = 5;
    private static final Duration WINDOW = Duration.ofMinutes(15);

    private final ConcurrentHashMap<String, List<Instant>> attempts = new ConcurrentHashMap<>();

    public void check(HttpServletRequest request) {
        String key = clientKey(request);
        Instant now = Instant.now();
        Instant cutoff = now.minus(WINDOW);
        attempts.compute(
                key,
                (k, list) -> {
                    List<Instant> l = list == null ? new ArrayList<>() : new ArrayList<>(list);
                    l.removeIf(i -> i.isBefore(cutoff));
                    if (l.size() >= MAX_ATTEMPTS) {
                        throw new ResponseStatusException(
                                HttpStatus.TOO_MANY_REQUESTS, "Too many registration attempts; try again later");
                    }
                    l.add(now);
                    return l;
                });
    }

    static String clientKey(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        return request.getRemoteAddr();
    }
}
