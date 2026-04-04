package com.treasurylens.services.league;

import com.treasurylens.services.auth.AuthService;

import com.treasurylens.dtos.league.LeagueActivityResponse;
import com.treasurylens.entities.league.League;
import com.treasurylens.entities.league.LeagueActivityEvent;
import com.treasurylens.entities.ledger.LedgerTransaction;
import com.treasurylens.entities.user.User;
import com.treasurylens.enums.league.LeagueActivityType;
import com.treasurylens.enums.transaction.TransactionType;
import com.treasurylens.repositories.league.LeagueActivityEventRepository;
import com.treasurylens.repositories.league.LeagueMembershipRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class LeagueActivityService {

    private final AuthService authService;
    private final LeagueActivityEventRepository leagueActivityEventRepository;
    private final LeagueMembershipRepository leagueMembershipRepository;

    public LeagueActivityService(
            AuthService authService,
            LeagueActivityEventRepository leagueActivityEventRepository,
            LeagueMembershipRepository leagueMembershipRepository) {
        this.authService = authService;
        this.leagueActivityEventRepository = leagueActivityEventRepository;
        this.leagueMembershipRepository = leagueMembershipRepository;
    }

    @Transactional
    public void deleteAllForLeague(Long leagueId) {
        leagueActivityEventRepository.deleteByLeague_Id(leagueId);
    }

    @Transactional
    public void recordMemberJoined(League league, User actor) {
        LeagueActivityEvent e = new LeagueActivityEvent();
        e.setLeague(league);
        e.setActor(actor);
        e.setEventType(LeagueActivityType.MEMBER_JOINED);
        leagueActivityEventRepository.save(e);
    }

    @Transactional
    public void recordTrade(League league, User actor, LedgerTransaction tx) {
        LeagueActivityType t =
                tx.getType() == TransactionType.BUY ? LeagueActivityType.BOUGHT : LeagueActivityType.SOLD;
        LeagueActivityEvent e = new LeagueActivityEvent();
        e.setLeague(league);
        e.setActor(actor);
        e.setEventType(t);
        e.setSymbol(tx.getAsset().getSymbol());
        e.setQuantity(tx.getQuantity());
        e.setTotalAmount(tx.getTotalAmount());
        e.setLedgerTransactionId(tx.getId());
        leagueActivityEventRepository.save(e);
    }

    @Transactional(readOnly = true)
    public Page<LeagueActivityResponse> feed(Long leagueId, Pageable pageable) {
        User user = authService.requireCurrentUser();
        leagueMembershipRepository
                .findByLeague_IdAndUser_Id(leagueId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Not a league member"));
        return leagueActivityEventRepository.findByLeague_IdOrderByCreatedAtDesc(leagueId, pageable).map(this::toResponse);
    }

    private LeagueActivityResponse toResponse(LeagueActivityEvent e) {
        User actor = e.getActor();
        String display =
                leagueMembershipRepository
                        .findByLeague_IdAndUser_Id(e.getLeague().getId(), actor.getId())
                        .map(
                                m -> {
                                    String d = m.getDisplayName();
                                    if (d != null && !d.isBlank()) {
                                        return d;
                                    }
                                    return actor.getFullName();
                                })
                        .orElse(actor.getFullName());
        return new LeagueActivityResponse(
                e.getId(),
                e.getLeague().getId(),
                actor.getId(),
                display,
                e.getEventType(),
                e.getSymbol(),
                e.getQuantity(),
                e.getTotalAmount(),
                e.getCreatedAt());
    }
}
