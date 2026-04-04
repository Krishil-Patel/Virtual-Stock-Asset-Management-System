package com.treasurylens.controllers.portfolio;

import com.treasurylens.dtos.portfolio.CreatePortfolioRequest;
import com.treasurylens.dtos.portfolio.PortfolioResponse;
import com.treasurylens.dtos.portfolio.UpdatePortfolioRequest;
import com.treasurylens.services.portfolio.PortfolioService;
import jakarta.validation.Valid;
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
@RequestMapping("/api/v1/portfolios")
public class PortfolioController {

    private final PortfolioService portfolioService;

    public PortfolioController(PortfolioService portfolioService) {
        this.portfolioService = portfolioService;
    }

    @GetMapping
    public List<PortfolioResponse> list() {
        return portfolioService.listPortfolios();
    }

    @GetMapping("/{portfolioId}")
    public PortfolioResponse get(@PathVariable Long portfolioId) {
        return portfolioService.getPortfolio(portfolioId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PortfolioResponse create(@Valid @RequestBody CreatePortfolioRequest request) {
        return portfolioService.createPortfolio(request);
    }

    @PutMapping("/{portfolioId}")
    public PortfolioResponse update(
            @PathVariable Long portfolioId, @Valid @RequestBody UpdatePortfolioRequest request) {
        return portfolioService.updatePortfolio(portfolioId, request);
    }

    @DeleteMapping("/{portfolioId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long portfolioId) {
        portfolioService.deletePortfolio(portfolioId);
    }
}
