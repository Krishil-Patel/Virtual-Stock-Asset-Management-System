package com.treasurylens.repositories.league;

import com.treasurylens.entities.league.LeagueActivityEvent;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LeagueActivityEventRepository extends JpaRepository<LeagueActivityEvent, Long> {

    Page<LeagueActivityEvent> findByLeague_IdOrderByCreatedAtDesc(Long leagueId, Pageable pageable);

    void deleteByLeague_Id(Long leagueId);
}
