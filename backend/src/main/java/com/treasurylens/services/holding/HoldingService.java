package com.treasurylens.services.holding;

import com.treasurylens.services.audit.AuditService;
import com.treasurylens.services.auth.AuthService;
import com.treasurylens.services.portfolio.PortfolioService;

import com.treasurylens.dtos.holding.CreateHoldingRequest;
import com.treasurylens.dtos.holding.HoldingResponse;
import com.treasurylens.dtos.holding.UpdateHoldingRequest;
import com.treasurylens.entities.asset.Asset;
import com.treasurylens.entities.holding.Holding;
import com.treasurylens.entities.portfolio.Portfolio;
import com.treasurylens.entities.user.User;
import com.treasurylens.enums.asset.AssetType;
import com.treasurylens.repositories.asset.AssetRepository;
import com.treasurylens.repositories.holding.HoldingRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class HoldingService {

    private final AuthService authService;
    private final PortfolioService portfolioService;
    private final HoldingRepository holdingRepository;
    private final AssetRepository assetRepository;
    private final AuditService auditService;

    public HoldingService(
            AuthService authService,
            PortfolioService portfolioService,
            HoldingRepository holdingRepository,
            AssetRepository assetRepository,
            AuditService auditService) {
        this.authService = authService;
        this.portfolioService = portfolioService;
        this.holdingRepository = holdingRepository;
        this.assetRepository = assetRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<HoldingResponse> listHoldings(Long portfolioId) {
        User user = authService.requireCurrentUser();
        portfolioService.requireOwnedPortfolio(user.getId(), portfolioId);
        return holdingRepository.findByPortfolioId(portfolioId).stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public HoldingResponse getHolding(Long holdingId) {
        User user = authService.requireCurrentUser();
        Holding h = requireOwnedHolding(user.getId(), holdingId);
        return toResponse(h);
    }

    @Transactional
    public HoldingResponse createHolding(Long portfolioId, CreateHoldingRequest request) {
        User user = authService.requireCurrentUser();
        Portfolio portfolio = portfolioService.requireOwnedPortfolio(user.getId(), portfolioId);
        assertNotLeaguePortfolio(portfolio);

        Asset asset = resolveAsset(request);

        holdingRepository
                .findByPortfolioIdAndAsset_Id(portfolioId, asset.getId())
                .ifPresent(
                        h -> {
                            throw new ResponseStatusException(
                                    HttpStatus.CONFLICT, "This asset is already in the portfolio");
                        });

        Holding h = new Holding();
        h.setPortfolio(portfolio);
        h.setAsset(asset);
        h.setQuantity(request.quantity().stripTrailingZeros());
        h.setAverageCost(request.averageCost() != null ? request.averageCost().stripTrailingZeros() : null);
        recalcMarketValue(h);
        Holding saved = holdingRepository.save(h);
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("portfolioId", portfolioId);
        meta.put("assetId", asset.getId());
        meta.put("symbol", asset.getSymbol());
        auditService.record(
                user, AuditService.ACTION_HOLDING_CREATED, "Holding", String.valueOf(saved.getId()), meta);
        return toResponse(saved);
    }

    @Transactional
    public HoldingResponse updateHolding(Long holdingId, UpdateHoldingRequest request) {
        User user = authService.requireCurrentUser();
        Holding h = requireOwnedHolding(user.getId(), holdingId);
        assertNotLeaguePortfolio(h.getPortfolio());
        h.setQuantity(request.quantity().stripTrailingZeros());
        h.setAverageCost(request.averageCost() != null ? request.averageCost().stripTrailingZeros() : null);
        recalcMarketValue(h);
        Holding saved = holdingRepository.save(h);
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("portfolioId", saved.getPortfolio().getId());
        meta.put("symbol", saved.getAsset().getSymbol());
        auditService.record(
                user, AuditService.ACTION_HOLDING_UPDATED, "Holding", String.valueOf(saved.getId()), meta);
        return toResponse(saved);
    }

    @Transactional
    public void deleteHolding(Long holdingId) {
        User user = authService.requireCurrentUser();
        Holding h = requireOwnedHolding(user.getId(), holdingId);
        assertNotLeaguePortfolio(h.getPortfolio());
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("portfolioId", h.getPortfolio().getId());
        meta.put("symbol", h.getAsset().getSymbol());
        auditService.record(user, AuditService.ACTION_HOLDING_DELETED, "Holding", String.valueOf(h.getId()), meta);
        holdingRepository.delete(h);
    }

    /**
     * Applies a market price to every holding for the asset and recomputes market value.
     * Used by the market-data sync; does not perform auth checks.
     */
    @Transactional
    public void applyLatestPriceToHoldings(Long assetId, BigDecimal price) {
        if (price == null) {
            return;
        }
        BigDecimal px = price.stripTrailingZeros();
        List<Holding> rows = holdingRepository.findByAsset_Id(assetId);
        for (Holding h : rows) {
            h.setCurrentPrice(px);
            recalcMarketValue(h);
            holdingRepository.save(h);
        }
    }

    private Asset resolveAsset(CreateHoldingRequest request) {
        if (request.assetId() != null) {
            return assetRepository
                    .findById(request.assetId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown asset id"));
        }
        if (request.symbol() == null || request.symbol().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Provide assetId or symbol");
        }
        String symbol = request.symbol().trim().toUpperCase();
        return assetRepository
                .findBySymbolIgnoreCase(symbol)
                .orElseGet(() -> createAsset(symbol, request));
    }

    private Asset createAsset(String symbol, CreateHoldingRequest request) {
        AssetType type = request.assetType() != null ? request.assetType() : AssetType.STOCK;
        String name =
                request.assetName() != null && !request.assetName().isBlank()
                        ? request.assetName().trim()
                        : symbol;
        Asset a = new Asset();
        a.setSymbol(symbol);
        a.setName(name);
        a.setType(type);
        a.setActive(true);
        return assetRepository.save(a);
    }

    private Holding requireOwnedHolding(Long userId, Long holdingId) {
        return holdingRepository
                .findByIdAndPortfolio_User_Id(holdingId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Holding not found"));
    }

    private static void assertNotLeaguePortfolio(Portfolio portfolio) {
        if (portfolio.getLeague() != null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Fantasy league positions are updated automatically when you record BUY/SELL transactions");
        }
    }

    private void recalcMarketValue(Holding h) {
        if (h.getQuantity() == null) {
            h.setMarketValue(null);
            return;
        }
        if (h.getCurrentPrice() != null) {
            h.setMarketValue(h.getQuantity().multiply(h.getCurrentPrice()).setScale(8, RoundingMode.HALF_UP));
        }
    }

    private HoldingResponse toResponse(Holding h) {
        Asset a = h.getAsset();
        return new HoldingResponse(
                h.getId(),
                h.getPortfolio().getId(),
                a.getId(),
                a.getSymbol(),
                a.getName(),
                a.getType(),
                h.getQuantity(),
                h.getAverageCost(),
                h.getCurrentPrice(),
                h.getMarketValue(),
                h.getCreatedAt(),
                h.getUpdatedAt());
    }
}
