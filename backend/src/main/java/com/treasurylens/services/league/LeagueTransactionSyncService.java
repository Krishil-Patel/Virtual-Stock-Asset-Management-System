package com.treasurylens.services.league;

import com.treasurylens.entities.asset.Asset;
import com.treasurylens.entities.holding.Holding;
import com.treasurylens.entities.ledger.LedgerTransaction;
import com.treasurylens.entities.portfolio.Portfolio;
import com.treasurylens.enums.asset.AssetType;
import com.treasurylens.enums.transaction.TransactionType;
import com.treasurylens.repositories.asset.AssetRepository;
import com.treasurylens.repositories.holding.HoldingRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Service
public class LeagueTransactionSyncService {

    private final HoldingRepository holdingRepository;
    private final AssetRepository assetRepository;

    public LeagueTransactionSyncService(HoldingRepository holdingRepository, AssetRepository assetRepository) {
        this.holdingRepository = holdingRepository;
        this.assetRepository = assetRepository;
    }

    @Transactional
    public void syncAfterCreate(LedgerTransaction tx) {
        Portfolio portfolio = tx.getPortfolio();
        if (portfolio.getLeague() == null) {
            return;
        }
        if (tx.getType() == TransactionType.BUY) {
            applyBuy(tx);
        } else if (tx.getType() == TransactionType.SELL) {
            applySell(tx);
        }
    }

    private void applyBuy(LedgerTransaction tx) {
        Portfolio portfolio = tx.getPortfolio();
        Asset asset = tx.getAsset();
        if (asset.getType() == AssetType.CASH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot BUY cash in a league portfolio");
        }
        String base = portfolio.getBaseCurrency().toUpperCase();
        if (asset.getSymbol().equalsIgnoreCase(base)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use BUY/SELL on securities; cash is your base currency");
        }

        BigDecimal cost = tx.getTotalAmount().abs().setScale(8, RoundingMode.HALF_UP);
        Holding cash = requireCashHolding(portfolio, base);
        if (cash.getQuantity().compareTo(cost) < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Insufficient cash");
        }

        BigDecimal qty = tx.getQuantity().stripTrailingZeros();
        BigDecimal unit =
                tx.getUnitPrice() != null
                        ? tx.getUnitPrice().stripTrailingZeros()
                        : cost.divide(qty, 8, RoundingMode.HALF_UP);

        BigDecimal newCashQty = cash.getQuantity().subtract(cost);
        cash.setQuantity(newCashQty);
        cash.setMarketValue(newCashQty.multiply(BigDecimal.ONE).setScale(8, RoundingMode.HALF_UP));
        holdingRepository.save(cash);

        Holding stock =
                holdingRepository
                        .findByPortfolioIdAndAsset_Id(portfolio.getId(), asset.getId())
                        .orElseGet(
                                () -> {
                                    Holding h = new Holding();
                                    h.setPortfolio(portfolio);
                                    h.setAsset(asset);
                                    return h;
                                });

        if (stock.getId() == null) {
            stock.setQuantity(qty);
            stock.setAverageCost(unit);
            stock.setCurrentPrice(unit);
            stock.setMarketValue(qty.multiply(unit).setScale(8, RoundingMode.HALF_UP));
        } else {
            BigDecimal oldQ = stock.getQuantity();
            BigDecimal oldAvg = stock.getAverageCost() != null ? stock.getAverageCost() : unit;
            BigDecimal newQ = oldQ.add(qty);
            BigDecimal newAvg =
                    oldQ.multiply(oldAvg)
                            .add(qty.multiply(unit))
                            .divide(newQ, 8, RoundingMode.HALF_UP);
            stock.setQuantity(newQ);
            stock.setAverageCost(newAvg);
            stock.setCurrentPrice(unit);
            stock.setMarketValue(newQ.multiply(unit).setScale(8, RoundingMode.HALF_UP));
        }
        holdingRepository.save(stock);
    }

    private void applySell(LedgerTransaction tx) {
        Portfolio portfolio = tx.getPortfolio();
        Asset asset = tx.getAsset();
        if (asset.getType() == AssetType.CASH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot SELL cash in a league portfolio");
        }
        String base = portfolio.getBaseCurrency().toUpperCase();
        BigDecimal proceeds = tx.getTotalAmount().abs().setScale(8, RoundingMode.HALF_UP);
        BigDecimal qty = tx.getQuantity().stripTrailingZeros();

        Holding stock =
                holdingRepository
                        .findByPortfolioIdAndAsset_Id(portfolio.getId(), asset.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "No position to sell"));

        if (stock.getQuantity().compareTo(qty) < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Insufficient shares");
        }

        BigDecimal remaining = stock.getQuantity().subtract(qty);
        if (remaining.compareTo(BigDecimal.ZERO) == 0) {
            holdingRepository.delete(stock);
        } else {
            BigDecimal px = stock.getCurrentPrice() != null ? stock.getCurrentPrice() : stock.getAverageCost();
            stock.setQuantity(remaining);
            if (px != null) {
                stock.setMarketValue(remaining.multiply(px).setScale(8, RoundingMode.HALF_UP));
            }
            holdingRepository.save(stock);
        }

        Holding cash = requireCashHolding(portfolio, base);
        BigDecimal newCashQty = cash.getQuantity().add(proceeds);
        cash.setQuantity(newCashQty);
        cash.setMarketValue(newCashQty.multiply(BigDecimal.ONE).setScale(8, RoundingMode.HALF_UP));
        holdingRepository.save(cash);
    }

    private Holding requireCashHolding(Portfolio portfolio, String baseCurrency) {
        Asset cashAsset =
                assetRepository
                        .findBySymbolIgnoreCase(baseCurrency)
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.BAD_REQUEST, "Cash asset missing for " + baseCurrency));
        return holdingRepository
                .findByPortfolioIdAndAsset_Id(portfolio.getId(), cashAsset.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cash holding missing"));
    }
}
