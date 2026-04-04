package com.treasurylens.repositories.portfolio;

import com.treasurylens.entities.portfolio.Portfolio;
import com.treasurylens.entities.user.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PortfolioRepository extends JpaRepository<Portfolio, Long> {

    List<Portfolio> findByUser(User user);

    List<Portfolio> findByUserId(Long userId);

    Optional<Portfolio> findByIdAndUser_Id(Long id, Long userId);

    Optional<Portfolio> findByUser_IdAndLeague_Id(Long userId, Long leagueId);

    List<Portfolio> findByLeague_Id(Long leagueId);
}
