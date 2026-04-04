package com.treasurylens.services.auth;

import com.treasurylens.dtos.auth.RegisterRequest;
import com.treasurylens.dtos.user.UserResponse;
import com.treasurylens.entities.user.User;
import com.treasurylens.enums.user.UserRole;
import com.treasurylens.enums.user.UserStatus;
import com.treasurylens.repositories.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {

    private static final String EMAIL_CLAIM = "email";

    private final UserRepository userRepository;

    public AuthService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public UserResponse getCurrentUser() {
        return toResponse(requireCurrentUser());
    }

    @Transactional(readOnly = true)
    public User requireCurrentUser() {
        Object principal = SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        if (!(principal instanceof Jwt jwt)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid authentication");
        }
        return resolveUser(jwt);
    }

    @Transactional
    public User registerLocal(RegisterRequest request) {
        if (userRepository.existsByEmail(request.email().trim().toLowerCase())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
        }
        User user = new User();
        user.setEmail(request.email().trim().toLowerCase());
        user.setFullName(request.fullName().trim());
        user.setRole(UserRole.USER);
        user.setStatus(UserStatus.ACTIVE);
        return userRepository.save(user);
    }

    @Transactional
    User resolveUser(Jwt jwt) {
        String sub = jwt.getSubject();
        if (sub == null || sub.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Token missing subject");
        }

        return userRepository
                .findByCognitoSubject(sub)
                .or(() -> tryResolveByNumericId(sub))
                .or(() -> jitProvisionFromCognito(jwt, sub))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private java.util.Optional<User> tryResolveByNumericId(String sub) {
        try {
            long id = Long.parseLong(sub);
            return userRepository.findById(id);
        } catch (NumberFormatException e) {
            return java.util.Optional.empty();
        }
    }

    private java.util.Optional<User> jitProvisionFromCognito(Jwt jwt, String cognitoSub) {
        String email = jwt.getClaimAsString(EMAIL_CLAIM);
        if (email == null || email.isBlank()) {
            return java.util.Optional.empty();
        }
        email = email.trim().toLowerCase();
        java.util.Optional<User> existing = userRepository.findByEmail(email);
        if (existing.isPresent()) {
            User u = existing.get();
            if (u.getCognitoSubject() == null) {
                u.setCognitoSubject(cognitoSub);
                return java.util.Optional.of(userRepository.save(u));
            }
            if (cognitoSub.equals(u.getCognitoSubject())) {
                return java.util.Optional.of(u);
            }
            return java.util.Optional.empty();
        }
        User created = new User();
        created.setCognitoSubject(cognitoSub);
        created.setEmail(email);
        created.setFullName(email.contains("@") ? email.substring(0, email.indexOf('@')) : email);
        created.setRole(UserRole.USER);
        created.setStatus(UserStatus.ACTIVE);
        return java.util.Optional.of(userRepository.save(created));
    }

    public UserResponse toResponse(User user) {
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getRole(),
                user.getStatus(),
                user.getCognitoSubject());
    }
}
