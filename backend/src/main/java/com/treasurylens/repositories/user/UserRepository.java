package com.treasurylens.repositories.user;

import com.treasurylens.entities.user.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    Optional<User> findByCognitoSubject(String cognitoSubject);

    boolean existsByEmail(String email);
}
