package com.treasurylens.dtos.user;

import com.treasurylens.enums.user.UserRole;
import com.treasurylens.enums.user.UserStatus;

public record UserResponse(
        Long id,
        String email,
        String fullName,
        UserRole role,
        UserStatus status,
        String cognitoSubject
) {
}
