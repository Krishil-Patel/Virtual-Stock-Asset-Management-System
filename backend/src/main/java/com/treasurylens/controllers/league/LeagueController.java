package com.treasurylens.controllers.league;

import com.treasurylens.dtos.league.CreateLeagueRequest;
import com.treasurylens.dtos.league.JoinLeagueRequest;
import com.treasurylens.dtos.league.LeaderboardRowResponse;
import com.treasurylens.dtos.league.LeagueActivityResponse;
import com.treasurylens.dtos.league.LeagueDetailResponse;
import com.treasurylens.dtos.league.LeagueMemberResponse;
import com.treasurylens.dtos.league.LeagueResponse;
import com.treasurylens.dtos.league.UpdateLeagueMemberProfileRequest;
import com.treasurylens.dtos.league.UpdateLeagueRequest;
import com.treasurylens.dtos.league.WeeklyLeaderRowResponse;
import com.treasurylens.services.league.LeagueActivityService;
import com.treasurylens.services.league.LeagueLeaderboardService;
import com.treasurylens.services.league.LeagueService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/leagues")
public class LeagueController {

    private final LeagueService leagueService;
    private final LeagueLeaderboardService leagueLeaderboardService;
    private final LeagueActivityService leagueActivityService;

    public LeagueController(
            LeagueService leagueService,
            LeagueLeaderboardService leagueLeaderboardService,
            LeagueActivityService leagueActivityService) {
        this.leagueService = leagueService;
        this.leagueLeaderboardService = leagueLeaderboardService;
        this.leagueActivityService = leagueActivityService;
    }

    @GetMapping
    public List<LeagueResponse> listMine() {
        return leagueService.listMyLeagues();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public LeagueResponse create(@Valid @RequestBody CreateLeagueRequest request) {
        return leagueService.createLeague(request);
    }

    @PostMapping("/join")
    public LeagueResponse join(@Valid @RequestBody JoinLeagueRequest request) {
        return leagueService.joinLeague(request);
    }

    @GetMapping("/{leagueId}")
    public LeagueDetailResponse get(@PathVariable Long leagueId) {
        return leagueService.getLeague(leagueId);
    }

    @GetMapping("/{leagueId}/leaderboard")
    public Page<LeaderboardRowResponse> leaderboard(
            @PathVariable Long leagueId, @PageableDefault(size = 20) Pageable pageable) {
        return leagueLeaderboardService.leaderboard(leagueId, pageable);
    }

    @GetMapping("/{leagueId}/weekly")
    public List<WeeklyLeaderRowResponse> weekly(@PathVariable Long leagueId) {
        return leagueLeaderboardService.weeklyStandings(leagueId);
    }

    @GetMapping("/{leagueId}/activity")
    public Page<LeagueActivityResponse> activity(
            @PathVariable Long leagueId, @PageableDefault(size = 30) Pageable pageable) {
        return leagueActivityService.feed(leagueId, pageable);
    }

    @PutMapping("/{leagueId}/me")
    public LeagueMemberResponse updateMyProfile(
            @PathVariable Long leagueId, @Valid @RequestBody UpdateLeagueMemberProfileRequest request) {
        return leagueService.updateMyLeagueProfile(leagueId, request);
    }

    @PutMapping("/{leagueId}")
    public LeagueResponse update(@PathVariable Long leagueId, @Valid @RequestBody UpdateLeagueRequest request) {
        return leagueService.updateLeague(leagueId, request);
    }

    @DeleteMapping("/{leagueId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long leagueId) {
        leagueService.deleteLeague(leagueId);
    }
}
