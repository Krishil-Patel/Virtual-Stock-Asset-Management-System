package com.treasurylens.config.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtDecoders;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.util.StringUtils;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;

@Configuration
public class JwtDecoderConfig {

    @Bean
    JwtDecoder jwtDecoder(
            @Value("${app.security.cognito-issuer:}") String cognitoIssuer,
            @Value("${app.security.jwt-secret:}") String jwtSecret) {
        if (StringUtils.hasText(cognitoIssuer)) {
            return JwtDecoders.fromIssuerLocation(cognitoIssuer.trim());
        }
        if (!StringUtils.hasText(jwtSecret)) {
            throw new IllegalStateException(
                    "Configure app.security.cognito-issuer (Cognito) or app.security.jwt-secret (local HS256).");
        }
        byte[] secretBytes = jwtSecret.getBytes(StandardCharsets.UTF_8);
        if (secretBytes.length < 32) {
            throw new IllegalStateException("app.security.jwt-secret must be at least 32 bytes (256 bits).");
        }
        SecretKey secretKey = new SecretKeySpec(secretBytes, "HmacSHA256");
        return NimbusJwtDecoder.withSecretKey(secretKey).build();
    }
}
