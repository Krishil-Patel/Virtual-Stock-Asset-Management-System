package com.treasurylens.services.auth;

import com.treasurylens.entities.user.User;
import com.treasurylens.enums.user.UserRole;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;

@Service
@ConditionalOnProperty(name = "app.security.dev-auth-enabled", havingValue = "true")
public class LocalJwtIssuer {

    private static final long EXPIRY_HOURS = 8;

    private final SecretKey key;

    public LocalJwtIssuer(@Value("${app.security.jwt-secret}") String jwtSecret) {
        byte[] bytes = jwtSecret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 32) {
            throw new IllegalStateException("app.security.jwt-secret must be at least 32 bytes.");
        }
        this.key = Keys.hmacShaKeyFor(bytes);
    }

    public String createAccessToken(User user) {
        return createAccessToken(user, null);
    }

    /**
     * @param roleOverride optional claim for local testing (e.g. ADMIN) without mutating the user row
     */
    public String createAccessToken(User user, UserRole roleOverride) {
        Instant now = Instant.now();
        Instant exp = now.plus(EXPIRY_HOURS, ChronoUnit.HOURS);
        String role = roleOverride != null ? roleOverride.name() : user.getRole().name();
        return Jwts.builder()
                .issuer("treasurylens-local")
                .subject(String.valueOf(user.getId()))
                .claim("email", user.getEmail())
                .claim("role", role)
                .issuedAt(Date.from(now))
                .expiration(Date.from(exp))
                .signWith(key)
                .compact();
    }

    public long expiresInSeconds() {
        return EXPIRY_HOURS * 3600;
    }
}
