package com.treasurylens.controllers.account;

import com.treasurylens.dtos.account.AccountSettingsResponse;
import com.treasurylens.dtos.user.UpdateProfileRequest;
import com.treasurylens.dtos.user.UpdateUserPreferencesRequest;
import com.treasurylens.dtos.user.UserPreferencesResponse;
import com.treasurylens.dtos.user.UserResponse;
import com.treasurylens.services.account.AccountService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/account")
public class AccountController {

    private final AccountService accountService;

    public AccountController(AccountService accountService) {
        this.accountService = accountService;
    }

    @GetMapping("/settings")
    public AccountSettingsResponse getSettings() {
        return accountService.getSettings();
    }

    @PatchMapping("/profile")
    public UserResponse updateProfile(@Valid @RequestBody UpdateProfileRequest request) {
        return accountService.updateProfile(request);
    }

    @PatchMapping("/preferences")
    public UserPreferencesResponse updatePreferences(@Valid @RequestBody UpdateUserPreferencesRequest request) {
        return accountService.updatePreferences(request);
    }
}
