package com.treasurylens.config.dev;

import com.treasurylens.entities.user.User;
import com.treasurylens.enums.user.UserRole;
import com.treasurylens.enums.user.UserStatus;
import com.treasurylens.repositories.user.UserRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Profile("local")
@Order(0)
public class LocalDevUserInitializer implements ApplicationRunner {

    private final UserRepository userRepository;

    public LocalDevUserInitializer(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (userRepository.count() > 0) {
            return;
        }
        seed("dev@treasurylens.local", "Local Dev User", UserRole.ANALYST);
        seed("admin@treasurylens.local", "Local Admin", UserRole.ADMIN);
    }

    private void seed(String email, String fullName, UserRole role) {
        User user = new User();
        user.setEmail(email);
        user.setFullName(fullName);
        user.setRole(role);
        user.setStatus(UserStatus.ACTIVE);
        userRepository.save(user);
    }
}
