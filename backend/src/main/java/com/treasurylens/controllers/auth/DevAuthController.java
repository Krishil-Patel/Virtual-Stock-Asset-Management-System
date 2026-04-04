package com.treasurylens.controllers.auth;

import com.treasurylens.dtos.auth.DevTokenRequest;
import com.treasurylens.dtos.auth.RegisterRequest;
import com.treasurylens.dtos.auth.TokenResponse;
import com.treasurylens.dtos.user.UserResponse;
import com.treasurylens.repositories.user.UserRepository;
import com.treasurylens.config.security.DevRegistrationRateLimiter;
import com.treasurylens.services.auth.AuthService;
import com.treasurylens.services.auth.LocalJwtIssuer;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/auth")
@ConditionalOnProperty(name = "app.security.dev-auth-enabled", havingValue = "true")
public class DevAuthController {

    private final AuthService authService;
    private final UserRepository userRepository;
    private final LocalJwtIssuer localJwtIssuer;
    private final DevRegistrationRateLimiter registrationRateLimiter;

    public DevAuthController(
            AuthService authService,
            UserRepository userRepository,
            LocalJwtIssuer localJwtIssuer,
            DevRegistrationRateLimiter registrationRateLimiter) {
        this.authService = authService;
        this.userRepository = userRepository;
        this.localJwtIssuer = localJwtIssuer;
        this.registrationRateLimiter = registrationRateLimiter;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse register(@Valid @RequestBody RegisterRequest request, HttpServletRequest httpRequest) {
        registrationRateLimiter.check(httpRequest);
        return authService.toResponse(authService.registerLocal(request));
    }

    @PostMapping("/dev-token")
    public TokenResponse devToken(@Valid @RequestBody DevTokenRequest request) {
        String email = request.email().trim().toLowerCase();
        return userRepository
                .findByEmail(email)
                .map(
                        user ->
                                new TokenResponse(
                                        localJwtIssuer.createAccessToken(user, request.assumeRole()),
                                        "Bearer",
                                        localJwtIssuer.expiresInSeconds()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found: " + email));
    }
}
