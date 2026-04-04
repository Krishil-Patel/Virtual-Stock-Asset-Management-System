package com.treasurylens.dtos.auth;

import com.treasurylens.enums.user.UserRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

/**
 * {@code assumeRole} is used only by {@code POST /api/v1/auth/dev-token} (local JWT): embeds that role in the token
 * without updating the user row.
 */
public record DevTokenRequest(@NotBlank @Email String email, UserRole assumeRole) {}
