package com.treasurylens.services.league;

import com.treasurylens.services.auth.AuthService;

import com.treasurylens.dtos.league.CreateLeagueRequest;
import com.treasurylens.dtos.league.JoinLeagueRequest;
import com.treasurylens.dtos.league.LeagueDetailResponse;
import com.treasurylens.dtos.league.LeagueMemberResponse;
import com.treasurylens.dtos.league.LeagueResponse;
import com.treasurylens.dtos.league.UpdateLeagueMemberProfileRequest;
import com.treasurylens.dtos.league.UpdateLeagueRequest;
import com.treasurylens.entities.asset.Asset;
import com.treasurylens.entities.holding.Holding;
import com.treasurylens.entities.league.League;
import com.treasurylens.entities.league.LeagueMembership;
import com.treasurylens.entities.portfolio.Portfolio;
import com.treasurylens.entities.user.User;
import com.treasurylens.enums.asset.AssetType;
import com.treasurylens.enums.league.LeagueMembershipRole;
import com.treasurylens.enums.league.LeagueMembershipStatus;
import com.treasurylens.enums.league.LeagueStatus;
import com.treasurylens.enums.transaction.TransactionType;
import com.treasurylens.repositories.alert.AlertEventRepository;
import com.treasurylens.repositories.asset.AssetRepository;
import com.treasurylens.repositories.holding.HoldingRepository;
import com.treasurylens.repositories.league.LeagueMembershipRepository;
import com.treasurylens.repositories.league.LeagueRepository;
import com.treasurylens.repositories.ledger.LedgerTransactionRepository;
import com.treasurylens.repositories.portfolio.PortfolioRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class LeagueService {

    private static final String INVITE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final AuthService authService;
    private final LeagueRepository leagueRepository;
    private final LeagueMembershipRepository leagueMembershipRepository;
    private final PortfolioRepository portfolioRepository;
    private final AssetRepository assetRepository;
    private final HoldingRepository holdingRepository;
    private final LedgerTransactionRepository ledgerTransactionRepository;
    private final AlertEventRepository alertEventRepository;
    private final LeagueActivityService leagueActivityService;
    private final SecureRandom random = new SecureRandom();

    public LeagueService(
            AuthService authService,
            LeagueRepository leagueRepository,
            LeagueMembershipRepository leagueMembershipRepository,
            PortfolioRepository portfolioRepository,
            AssetRepository assetRepository,
            HoldingRepository holdingRepository,
            LedgerTransactionRepository ledgerTransactionRepository,
            AlertEventRepository alertEventRepository,
            LeagueActivityService leagueActivityService) {
        this.authService = authService;
        this.leagueRepository = leagueRepository;
        this.leagueMembershipRepository = leagueMembershipRepository;
        this.portfolioRepository = portfolioRepository;
        this.assetRepository = assetRepository;
        this.holdingRepository = holdingRepository;
        this.ledgerTransactionRepository = ledgerTransactionRepository;
        this.alertEventRepository = alertEventRepository;
        this.leagueActivityService = leagueActivityService;
    }

    @Transactional
    public LeagueResponse createLeague(CreateLeagueRequest request) {
        User user = authService.requireCurrentUser();
        League league = new League();
        league.setName(request.name().trim());
        league.setDescription(trimToNull(request.description()));
        league.setInviteCode(generateUniqueInviteCode());
        league.setStartingBalance(request.startingBalance().stripTrailingZeros());
        league.setBaseCurrency(request.baseCurrency().trim().toUpperCase());
        league.setStartsAt(request.startsAt());
        league.setEndsAt(request.endsAt());
        league.setStatus(LeagueStatus.ACTIVE);
        league.setCreatedBy(user);
        league = leagueRepository.save(league);
        seedMember(league, user, LeagueMembershipRole.OWNER);
        refreshLeagueStatus(league);
        return toResponse(league);
    }

    @Transactional
    public LeagueResponse joinLeague(JoinLeagueRequest request) {
        User user = authService.requireCurrentUser();
        League league =
                leagueRepository
                        .findByInviteCodeIgnoreCase(request.inviteCode().trim())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Invalid invite code"));
        refreshLeagueStatus(league);
        if (!canJoin(league)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This league is not accepting new members");
        }
        if (leagueMembershipRepository.existsByLeague_IdAndUser_Id(league.getId(), user.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Already a member");
        }
        seedMember(league, user, LeagueMembershipRole.MEMBER);
        return toResponse(leagueRepository.findById(league.getId()).orElseThrow());
    }

    @Transactional(readOnly = true)
    public List<LeagueResponse> listMyLeagues() {
        User user = authService.requireCurrentUser();
        return leagueMembershipRepository.findByUser_IdAndStatus(user.getId(), LeagueMembershipStatus.ACTIVE).stream()
                .map(LeagueMembership::getLeague)
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public LeagueDetailResponse getLeague(Long leagueId) {
        User user = authService.requireCurrentUser();
        League league = leagueRepository.findById(leagueId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        refreshLeagueStatus(league);
        LeagueMembership mine =
                leagueMembershipRepository
                        .findByLeague_IdAndUser_Id(leagueId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Not a league member"));
        List<LeagueMembership> members =
                leagueMembershipRepository.findByLeague_IdAndStatus(leagueId, LeagueMembershipStatus.ACTIVE);
        List<LeagueMemberResponse> memberRows =
                members.stream()
                        .map(
                                m ->
                                        new LeagueMemberResponse(
                                                m.getUser().getId(),
                                                m.getUser().getFullName(),
                                                m.getDisplayName(),
                                                m.getRole(),
                                                m.getJoinedAt(),
                                                m.getPortfolio().getId()))
                        .toList();
        return new LeagueDetailResponse(
                league.getId(),
                league.getName(),
                league.getDescription(),
                league.getInviteCode(),
                league.getStartingBalance(),
                league.getBaseCurrency(),
                league.getStartsAt(),
                league.getEndsAt(),
                league.getStatus(),
                league.getCreatedBy().getId(),
                mine.getPortfolio().getId(),
                isTradingOpen(league),
                league.getCreatedAt(),
                league.getUpdatedAt(),
                memberRows);
    }

    @Transactional
    public LeagueResponse updateLeague(Long leagueId, UpdateLeagueRequest request) {
        User user = authService.requireCurrentUser();
        League league = leagueRepository.findById(leagueId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        LeagueMembership m =
                leagueMembershipRepository
                        .findByLeague_IdAndUser_Id(leagueId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        if (m.getRole() != LeagueMembershipRole.OWNER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the owner can update league settings");
        }
        if (request.name() != null && !request.name().isBlank()) {
            league.setName(request.name().trim());
        }
        if (request.description() != null) {
            league.setDescription(trimToNull(request.description()));
        }
        if (request.endsAt() != null) {
            league.setEndsAt(request.endsAt());
        }
        League saved = leagueRepository.save(league);
        refreshLeagueStatus(saved);
        return toResponse(saved);
    }

    @Transactional
    public LeagueMemberResponse updateMyLeagueProfile(Long leagueId, UpdateLeagueMemberProfileRequest request) {
        User user = authService.requireCurrentUser();
        LeagueMembership m =
                leagueMembershipRepository
                        .findByLeague_IdAndUser_Id(leagueId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Not a league member"));
        if (request.displayName() != null) {
            String t = request.displayName().trim();
            m.setDisplayName(t.isEmpty() ? null : t);
        }
        leagueMembershipRepository.save(m);
        return new LeagueMemberResponse(
                user.getId(),
                user.getFullName(),
                m.getDisplayName(),
                m.getRole(),
                m.getJoinedAt(),
                m.getPortfolio().getId());
    }

    @Transactional
    public void deleteLeague(Long leagueId) {
        User user = authService.requireCurrentUser();
        League league = leagueRepository.findById(leagueId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        LeagueMembership mine =
                leagueMembershipRepository
                        .findByLeague_IdAndUser_Id(leagueId, user.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Not a league member"));
        if (mine.getRole() != LeagueMembershipRole.OWNER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the league owner can delete the league");
        }
        leagueActivityService.deleteAllForLeague(leagueId);
        List<LeagueMembership> memberships = leagueMembershipRepository.findByLeague_Id(leagueId);
        List<Long> portfolioIds =
                memberships.stream().map(m -> m.getPortfolio().getId()).toList();
        for (Long portfolioId : portfolioIds) {
            holdingRepository.deleteByPortfolio_Id(portfolioId);
            ledgerTransactionRepository.deleteByPortfolio_Id(portfolioId);
            alertEventRepository.deleteByPortfolio_Id(portfolioId);
        }
        leagueMembershipRepository.deleteAll(memberships);
        portfolioRepository.deleteAllById(portfolioIds);
        leagueRepository.delete(league);
    }

    public void assertLeagueTradeAllowed(Portfolio portfolio, TransactionType type) {
        if (portfolio.getLeague() == null) {
            return;
        }
        if (type != TransactionType.BUY && type != TransactionType.SELL) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Fantasy league portfolios only support BUY and SELL transactions");
        }
        League league =
                leagueRepository
                        .findById(portfolio.getLeague().getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "League not found"));
        refreshLeagueStatus(league);
        if (!isTradingOpen(league)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trading is closed for this league");
        }
    }

    @Transactional
    public void refreshLeagueStatus(League league) {
        if (league.getStatus() == LeagueStatus.ACTIVE
                && league.getEndsAt() != null
                && Instant.now().isAfter(league.getEndsAt())) {
            league.setStatus(LeagueStatus.ENDED);
            leagueRepository.save(league);
        }
    }

    public boolean isTradingOpen(League league) {
        if (league.getStatus() == LeagueStatus.ENDED || league.getStatus() == LeagueStatus.DRAFT) {
            return false;
        }
        Instant now = Instant.now();
        if (league.getStartsAt() != null && now.isBefore(league.getStartsAt())) {
            return false;
        }
        if (league.getEndsAt() != null && now.isAfter(league.getEndsAt())) {
            return false;
        }
        return league.getStatus() == LeagueStatus.ACTIVE;
    }

    private boolean canJoin(League league) {
        if (league.getStatus() == LeagueStatus.ENDED) {
            return false;
        }
        if (league.getEndsAt() != null && Instant.now().isAfter(league.getEndsAt())) {
            return false;
        }
        return league.getStatus() == LeagueStatus.ACTIVE;
    }

    private void seedMember(League league, User user, LeagueMembershipRole role) {
        Portfolio portfolio = new Portfolio();
        portfolio.setUser(user);
        portfolio.setLeague(league);
        portfolio.setName("Fantasy: " + league.getName());
        portfolio.setBaseCurrency(league.getBaseCurrency());
        portfolio.setDescription("Virtual league portfolio");
        portfolio = portfolioRepository.save(portfolio);

        LeagueMembership m = new LeagueMembership();
        m.setLeague(league);
        m.setUser(user);
        m.setPortfolio(portfolio);
        m.setRole(role);
        m.setStatus(LeagueMembershipStatus.ACTIVE);
        m.setBaselineValue(league.getStartingBalance());
        m.setJoinedAt(Instant.now());
        leagueMembershipRepository.save(m);

        Asset cashAsset = getOrCreateCashAsset(league.getBaseCurrency());
        Holding cash = new Holding();
        cash.setPortfolio(portfolio);
        cash.setAsset(cashAsset);
        cash.setQuantity(league.getStartingBalance().stripTrailingZeros());
        cash.setAverageCost(BigDecimal.ONE);
        cash.setCurrentPrice(BigDecimal.ONE);
        cash.setMarketValue(league.getStartingBalance().setScale(8, RoundingMode.HALF_UP));
        holdingRepository.save(cash);
        leagueActivityService.recordMemberJoined(league, user);
    }

    private Asset getOrCreateCashAsset(String baseCurrency) {
        String sym = baseCurrency.trim().toUpperCase();
        return assetRepository
                .findBySymbolIgnoreCase(sym)
                .orElseGet(
                        () -> {
                            Asset a = new Asset();
                            a.setSymbol(sym);
                            a.setName(sym + " cash");
                            a.setType(AssetType.CASH);
                            a.setActive(true);
                            return assetRepository.save(a);
                        });
    }

    private String generateUniqueInviteCode() {
        for (int attempt = 0; attempt < 50; attempt++) {
            StringBuilder sb = new StringBuilder(8);
            for (int i = 0; i < 8; i++) {
                sb.append(INVITE_CHARS.charAt(random.nextInt(INVITE_CHARS.length())));
            }
            String code = sb.toString();
            if (!leagueRepository.existsByInviteCodeIgnoreCase(code)) {
                return code;
            }
        }
        throw new IllegalStateException("Could not generate invite code");
    }

    private LeagueResponse toResponse(League league) {
        return new LeagueResponse(
                league.getId(),
                league.getName(),
                league.getDescription(),
                league.getInviteCode(),
                league.getStartingBalance(),
                league.getBaseCurrency(),
                league.getStartsAt(),
                league.getEndsAt(),
                league.getStatus(),
                league.getCreatedBy().getId(),
                league.getCreatedAt(),
                league.getUpdatedAt());
    }

    private static String trimToNull(String s) {
        if (s == null) {
            return null;
        }
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }
}
