package com.treasurylens.services.user;

import com.treasurylens.dtos.user.UserPreferencesResponse;
import com.treasurylens.entities.user.User;
import com.treasurylens.entities.settings.UserSettings;
import com.treasurylens.repositories.settings.UserSettingsRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserSettingsService {

    private final UserSettingsRepository userSettingsRepository;

    public UserSettingsService(UserSettingsRepository userSettingsRepository) {
        this.userSettingsRepository = userSettingsRepository;
    }

    @Transactional
    public UserSettings getOrCreateForUser(User user) {
        return userSettingsRepository
                .findByUser_Id(user.getId())
                .orElseGet(
                        () -> {
                            UserSettings s = new UserSettings();
                            s.setUser(user);
                            return userSettingsRepository.save(s);
                        });
    }

    @Transactional
    public UserSettings save(UserSettings settings) {
        return userSettingsRepository.save(settings);
    }

    public UserPreferencesResponse toResponse(UserSettings s) {
        return new UserPreferencesResponse(
                s.getTimezone(),
                s.getDisplayCurrency(),
                s.isEmailNotificationsEnabled(),
                s.isPushNotificationsEnabled(),
                s.isAlertDigestEnabled());
    }
}
