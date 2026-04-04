package com.treasurylens.services.account;

import com.treasurylens.services.auth.AuthService;
import com.treasurylens.services.user.UserSettingsService;

import com.treasurylens.dtos.account.AccountSettingsResponse;
import com.treasurylens.dtos.user.UpdateProfileRequest;
import com.treasurylens.dtos.user.UpdateUserPreferencesRequest;
import com.treasurylens.dtos.user.UserPreferencesResponse;
import com.treasurylens.dtos.user.UserResponse;
import com.treasurylens.entities.user.User;
import com.treasurylens.entities.settings.UserSettings;
import com.treasurylens.repositories.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class AccountService {

    private final AuthService authService;
    private final UserRepository userRepository;
    private final UserSettingsService userSettingsService;

    public AccountService(
            AuthService authService, UserRepository userRepository, UserSettingsService userSettingsService) {
        this.authService = authService;
        this.userRepository = userRepository;
        this.userSettingsService = userSettingsService;
    }

    @Transactional
    public AccountSettingsResponse getSettings() {
        User user = authService.requireCurrentUser();
        UserSettings settings = userSettingsService.getOrCreateForUser(user);
        return new AccountSettingsResponse(authService.toResponse(user), userSettingsService.toResponse(settings));
    }

    @Transactional
    public UserResponse updateProfile(UpdateProfileRequest request) {
        User user = authService.requireCurrentUser();
        user.setFullName(request.fullName().trim());
        userRepository.save(user);
        return authService.toResponse(user);
    }

    @Transactional
    public UserPreferencesResponse updatePreferences(UpdateUserPreferencesRequest request) {
        User user = authService.requireCurrentUser();
        UserSettings s = userSettingsService.getOrCreateForUser(user);
        if (StringUtils.hasText(request.timezone())) {
            s.setTimezone(request.timezone().trim());
        }
        if (StringUtils.hasText(request.displayCurrency())) {
            s.setDisplayCurrency(request.displayCurrency().trim().toUpperCase());
        }
        if (request.emailNotificationsEnabled() != null) {
            s.setEmailNotificationsEnabled(request.emailNotificationsEnabled());
        }
        if (request.pushNotificationsEnabled() != null) {
            s.setPushNotificationsEnabled(request.pushNotificationsEnabled());
        }
        if (request.alertDigestEnabled() != null) {
            s.setAlertDigestEnabled(request.alertDigestEnabled());
        }
        return userSettingsService.toResponse(userSettingsService.save(s));
    }
}
