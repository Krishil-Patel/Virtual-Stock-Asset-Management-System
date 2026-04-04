package com.treasurylens.services.portfolio;

import com.treasurylens.services.audit.AuditService;
import com.treasurylens.services.auth.AuthService;

import com.treasurylens.dtos.portfolio.CreatePortfolioRequest;
import com.treasurylens.dtos.portfolio.PortfolioResponse;
import com.treasurylens.dtos.portfolio.UpdatePortfolioRequest;
import com.treasurylens.entities.portfolio.Portfolio;
import com.treasurylens.entities.user.User;
import com.treasurylens.repositories.holding.HoldingRepository;
import com.treasurylens.repositories.portfolio.PortfolioRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class PortfolioService {

    private final AuthService authService;
    private final PortfolioRepository portfolioRepository;
    private final HoldingRepository holdingRepository;
    private final AuditService auditService;

    public PortfolioService(
            AuthService authService,
            PortfolioRepository portfolioRepository,
            HoldingRepository holdingRepository,
            AuditService auditService) {
        this.authService = authService;
        this.portfolioRepository = portfolioRepository;
        this.holdingRepository = holdingRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<PortfolioResponse> listPortfolios() {
        User user = authService.requireCurrentUser();
        return portfolioRepository.findByUserId(user.getId()).stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public PortfolioResponse getPortfolio(Long portfolioId) {
        User user = authService.requireCurrentUser();
        Portfolio p = requireOwnedPortfolio(user.getId(), portfolioId);
        return toResponse(p);
    }

    @Transactional
    public PortfolioResponse createPortfolio(CreatePortfolioRequest request) {
        User user = authService.requireCurrentUser();
        Portfolio p = new Portfolio();
        p.setUser(user);
        p.setName(request.name().trim());
        p.setBaseCurrency(request.baseCurrency().trim().toUpperCase());
        p.setDescription(request.description() != null ? request.description().trim() : null);
        Portfolio saved = portfolioRepository.save(p);
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("name", saved.getName());
        auditService.record(
                user, AuditService.ACTION_PORTFOLIO_CREATED, "Portfolio", String.valueOf(saved.getId()), meta);
        return toResponse(saved);
    }

    @Transactional
    public PortfolioResponse updatePortfolio(Long portfolioId, UpdatePortfolioRequest request) {
        User user = authService.requireCurrentUser();
        Portfolio p = requireOwnedPortfolio(user.getId(), portfolioId);
        if (p.getLeague() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot edit fantasy league portfolios here");
        }
        p.setName(request.name().trim());
        p.setBaseCurrency(request.baseCurrency().trim().toUpperCase());
        p.setDescription(request.description() != null ? request.description().trim() : null);
        Portfolio saved = portfolioRepository.save(p);
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("name", saved.getName());
        auditService.record(
                user, AuditService.ACTION_PORTFOLIO_UPDATED, "Portfolio", String.valueOf(saved.getId()), meta);
        return toResponse(saved);
    }

    @Transactional
    public void deletePortfolio(Long portfolioId) {
        User user = authService.requireCurrentUser();
        Portfolio p = requireOwnedPortfolio(user.getId(), portfolioId);
        if (p.getLeague() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Leave the league before deleting this portfolio");
        }
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("name", p.getName());
        auditService.record(
                user, AuditService.ACTION_PORTFOLIO_DELETED, "Portfolio", String.valueOf(p.getId()), meta);
        holdingRepository.deleteByPortfolio_Id(p.getId());
        portfolioRepository.delete(p);
    }

    @Transactional(readOnly = true)
    public Portfolio requireOwnedPortfolio(Long userId, Long portfolioId) {
        return portfolioRepository
                .findByIdAndUser_Id(portfolioId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Portfolio not found"));
    }

    private PortfolioResponse toResponse(Portfolio p) {
        return new PortfolioResponse(
                p.getId(),
                p.getUser().getId(),
                p.getName(),
                p.getBaseCurrency(),
                p.getDescription(),
                p.getLeague() != null ? p.getLeague().getId() : null,
                p.getCreatedAt(),
                p.getUpdatedAt());
    }
}
