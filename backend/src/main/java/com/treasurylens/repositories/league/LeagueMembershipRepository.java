package com.treasurylens.repositories.league;

import com.treasurylens.entities.league.LeagueMembership;
import com.treasurylens.enums.league.LeagueMembershipStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LeagueMembershipRepository extends JpaRepository<LeagueMembership, Long> {

    List<LeagueMembership> findByLeague_Id(Long leagueId);

    List<LeagueMembership> findByUser_IdAndStatus(Long userId, LeagueMembershipStatus status);

    List<LeagueMembership> findByLeague_IdAndStatus(Long leagueId, LeagueMembershipStatus status);

    Optional<LeagueMembership> findByLeague_IdAndUser_Id(Long leagueId, Long userId);

    boolean existsByLeague_IdAndUser_Id(Long leagueId, Long userId);
}
