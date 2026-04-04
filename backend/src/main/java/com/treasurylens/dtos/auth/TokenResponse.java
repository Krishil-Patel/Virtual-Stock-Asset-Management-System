package com.treasurylens.dtos.auth;

public record TokenResponse(String accessToken, String tokenType, long expiresInSeconds) {
}
