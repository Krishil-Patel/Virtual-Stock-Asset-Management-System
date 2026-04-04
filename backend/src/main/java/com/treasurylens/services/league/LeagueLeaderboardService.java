package com.treasurylens.services.league;

import com.treasurylens.services.auth.AuthService;

import com.treasurylens.dtos.league.LeaderboardRowResponse;
import com.treasurylens.dtos.league.WeeklyLeaderRowResponse;
import com.treasurylens.entities.asset.PriceSnapshot;
import com.treasurylens.entities.holding.Holding;
import com.treasurylens.entities.league.LeagueMembership;
import com.treasurylens.entities.user.User;
import com.treasurylens.enums.league.LeagueMembershipStatus;
import com.treasurylens.enums.transaction.TransactionType;
import com.treasurylens.repositories.asset.PriceSnapshotRepository;
import com.treasurylens.repositories.holding.HoldingRepository;
import com.treasurylens.repositories.league.LeagueMembershipRepository;
import com.treasurylens.repositories.ledger.LedgerTransactionRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

@Service
public class LeagueLeaderboardService {

    private static final List<TransactionType> TRADE_TYPES = List.of(TransactionType.BUY, TransactionType.SELL);

    private final AuthService authService;
    private final LeagueMembershipRepository leagueMembershipRepository;
    private final HoldingRepository holdingRepository;
    private final PriceSnapshotRepository priceSnapshotRepository;
    private final LedgerTransactionRepository ledgerTransactionRepository;

    public LeagueLeaderboardService(
            AuthService authService,
            LeagueMembershipRepository leagueMembershipRepository,
            HoldingRepository holdingRepository,
            PriceSnapshotRepository priceSnapshotRepository,
            LedgerTransactionRepository ledgerTransactionRepository) {
        this.authService = authService;
        this.leagueMembershipRepository = leagueMembershipRepository;
        this.holdingRepository = holdingRepository;
        this.priceSnapshotRepository = priceSnapshotRepository;
        this.ledgerTransactionRepository = ledgerTransactionRepository;
    }

    @Transactional(readOnly = true)
    public Page<LeaderboardRowResponse> leaderboard(Long leagueId, Pageable pageable) {
        User user = authService.requireCurrentUser();
        leagueMembershipRepository
                .findByLeague_IdAndUser_Id(leagueId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Not a league member"));

        List<LeagueMembership> members =
                leagueMembershipRepository.findByLeague_IdAndStatus(leagueId, LeagueMembershipStatus.ACTIVE);
        List<LeagueMembership> joinOrder =
                members.stream().sorted(Comparator.comparing(LeagueMembership::getJoinedAt)).toList();
        Set<Long> earlyBirdUserIds = new HashSet<>();
        for (int i = 0; i < Math.min(3, joinOrder.size()); i++) {
            earlyBirdUserIds.add(joinOrder.get(i).getUser().getId());
        }

        List<LeaderboardRowResponse> rows = new ArrayList<>();
        for (LeagueMembership m : members) {
            List<Holding> holdings = holdingRepository.findByPortfolioId(m.getPortfolio().getId());
            BigDecimal total = currentPortfolioValue(holdings);
            BigDecimal retPct = returnPct(m.getBaselineValue(), total);
            User u = m.getUser();
            String resolvedDisplay = resolveDisplayName(m, u);
            List<String> badges = new ArrayList<>();
            long trades = ledgerTransactionRepository.countByPortfolio_IdAndTypeIn(m.getPortfolio().getId(), TRADE_TYPES);
            if (trades > 0) {
                badges.add("TRADER");
            }
            if (earlyBirdUserIds.contains(u.getId())) {
                badges.add("EARLY_BIRD");
            }
            rows.add(
                    new LeaderboardRowResponse(
                            0,
                            u.getId(),
                            u.getFullName(),
                            resolvedDisplay,
                            m.getPortfolio().getId(),
                            total,
                            retPct,
                            m.getBaselineValue(),
                            badges));
        }
        rows.sort(
                Comparator.comparing(LeaderboardRowResponse::returnPct, Comparator.nullsLast(Comparator.naturalOrder()))
                        .reversed());
        for (int i = 0; i < rows.size(); i++) {
            LeaderboardRowResponse r = rows.get(i);
            int rank = i + 1;
            List<String> badges = new ArrayList<>(r.badges());
            if (rank <= 3) {
                badges.add("PODIUM");
            }
            rows.set(
                    i,
                    new LeaderboardRowResponse(
                            rank,
                            r.userId(),
                            r.fullName(),
                            r.displayName(),
                            r.portfolioId(),
                            r.totalValue(),
                            r.returnPct(),
                            r.baselineValue(),
                            badges));
        }
        int start = (int) pageable.getOffset();
        int end = Math.min(start + pageable.getPageSize(), rows.size());
        List<LeaderboardRowResponse> pageContent = start >= rows.size() ? List.of() : rows.subList(start, end);
        return new PageImpl<>(pageContent, pageable, rows.size());
    }

    /**
     * Calendar week (Mon 00:00 UTC) performance using current positions marked at week start (or join time if
     * later). Approximate if positions changed intra-week.
     */
    @Transactional(readOnly = true)
    public List<WeeklyLeaderRowResponse> weeklyStandings(Long leagueId) {
        User user = authService.requireCurrentUser();
        leagueMembershipRepository
                .findByLeague_IdAndUser_Id(leagueId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Not a league member"));

        Instant weekStart = weekStartUtc();
        List<LeagueMembership> members =
                leagueMembershipRepository.findByLeague_IdAndStatus(leagueId, LeagueMembershipStatus.ACTIVE);
        List<WeeklyLeaderRowResponse> rows = new ArrayList<>();
        for (LeagueMembership m : members) {
            List<Holding> holdings = holdingRepository.findByPortfolioId(m.getPortfolio().getId());
            Instant periodStart = m.getJoinedAt().isAfter(weekStart) ? m.getJoinedAt() : weekStart;
            BigDecimal vNow = currentPortfolioValue(holdings);
            BigDecimal vStart = portfolioValueAt(holdings, periodStart);
            BigDecimal weekPct = weekReturnPct(vStart, vNow);
            User u = m.getUser();
            String resolvedDisplay = resolveDisplayName(m, u);
            rows.add(
                    new WeeklyLeaderRowResponse(
                            0, u.getId(), resolvedDisplay, m.getPortfolio().getId(), weekPct, vNow));
        }
        rows.sort(
                Comparator.comparing(WeeklyLeaderRowResponse::weekReturnPct, Comparator.nullsLast(Comparator.naturalOrder()))
                        .reversed());
        List<WeeklyLeaderRowResponse> ranked = new ArrayList<>();
        for (int i = 0; i < rows.size(); i++) {
            WeeklyLeaderRowResponse r = rows.get(i);
            ranked.add(
                    new WeeklyLeaderRowResponse(
                            i + 1, r.userId(), r.displayName(), r.portfolioId(), r.weekReturnPct(), r.portfolioValueNow()));
        }
        return ranked;
    }

    private static Instant weekStartUtc() {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        return monday.atStartOfDay(ZoneOffset.UTC).toInstant();
    }

    private static String resolveDisplayName(LeagueMembership m, User u) {
        String d = m.getDisplayName();
        if (d != null && !d.isBlank()) {
            return d.trim();
        }
        return u.getFullName();
    }

    private BigDecimal weekReturnPct(BigDecimal vStart, BigDecimal vNow) {
        if (vStart == null || vStart.compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }
        if (vNow == null) {
            return null;
        }
        return vNow
                .subtract(vStart)
                .divide(vStart, 8, RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(100))
                .setScale(4, RoundingMode.HALF_UP);
    }

    private BigDecimal returnPct(BigDecimal baseline, BigDecimal current) {
        if (baseline == null || baseline.compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }
        if (current == null) {
            return null;
        }
        return current
                .subtract(baseline)
                .divide(baseline, 8, RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(100))
                .setScale(4, RoundingMode.HALF_UP);
    }

    private BigDecimal currentPortfolioValue(List<Holding> holdings) {
        if (holdings.isEmpty()) {
            return BigDecimal.ZERO.setScale(8, RoundingMode.HALF_UP);
        }
        boolean allMv = holdings.stream().allMatch(h -> h.getMarketValue() != null);
        if (allMv) {
            return holdings.stream()
                    .map(Holding::getMarketValue)
                    .reduce(BigDecimal.ZERO, BigDecimal::add)
                    .setScale(8, RoundingMode.HALF_UP);
        }
        return portfolioValueAt(holdings, Instant.now());
    }

    private BigDecimal portfolioValueAt(List<Holding> holdings, Instant asOf) {
        BigDecimal sum = BigDecimal.ZERO;
        for (Holding h : holdings) {
            BigDecimal q = h.getQuantity();
            if (q == null) {
                continue;
            }
            Optional<BigDecimal> px = priceAsOf(h.getAsset().getId(), asOf);
            BigDecimal p = px.orElse(h.getCurrentPrice());
            if (p == null) {
                continue;
            }
            sum = sum.add(q.multiply(p));
        }
        return sum.setScale(8, RoundingMode.HALF_UP);
    }

    private Optional<BigDecimal> priceAsOf(Long assetId, Instant asOf) {
        List<PriceSnapshot> snaps =
                priceSnapshotRepository.findAsOf(assetId, asOf, PageRequest.of(0, 1));
        if (snaps.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(snaps.get(0).getPrice());
    }
}
