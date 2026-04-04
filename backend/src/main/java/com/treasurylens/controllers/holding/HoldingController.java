package com.treasurylens.controllers.holding;

import com.treasurylens.dtos.holding.CreateHoldingRequest;
import com.treasurylens.dtos.holding.HoldingResponse;
import com.treasurylens.dtos.holding.UpdateHoldingRequest;
import com.treasurylens.services.holding.HoldingService;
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
@RequestMapping("/api/v1")
public class HoldingController {

    private final HoldingService holdingService;

    public HoldingController(HoldingService holdingService) {
        this.holdingService = holdingService;
    }

    @GetMapping("/portfolios/{portfolioId}/holdings")
    public List<HoldingResponse> listForPortfolio(@PathVariable Long portfolioId) {
        return holdingService.listHoldings(portfolioId);
    }

    @PostMapping("/portfolios/{portfolioId}/holdings")
    @ResponseStatus(HttpStatus.CREATED)
    public HoldingResponse create(
            @PathVariable Long portfolioId, @Valid @RequestBody CreateHoldingRequest request) {
        return holdingService.createHolding(portfolioId, request);
    }

    @GetMapping("/holdings/{holdingId}")
    public HoldingResponse get(@PathVariable Long holdingId) {
        return holdingService.getHolding(holdingId);
    }

    @PutMapping("/holdings/{holdingId}")
    public HoldingResponse update(@PathVariable Long holdingId, @Valid @RequestBody UpdateHoldingRequest request) {
        return holdingService.updateHolding(holdingId, request);
    }

    @DeleteMapping("/holdings/{holdingId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long holdingId) {
        holdingService.deleteHolding(holdingId);
    }
}
