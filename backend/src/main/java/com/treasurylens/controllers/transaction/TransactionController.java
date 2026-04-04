package com.treasurylens.controllers.transaction;

import com.treasurylens.dtos.transaction.CreateTransactionRequest;
import com.treasurylens.dtos.transaction.TransactionResponse;
import com.treasurylens.dtos.transaction.TransactionSummaryResponse;
import com.treasurylens.dtos.transaction.UpdateTransactionRequest;
import com.treasurylens.enums.transaction.TransactionType;
import com.treasurylens.services.transaction.TransactionService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api/v1/transactions")
public class TransactionController {

    private final TransactionService transactionService;

    public TransactionController(TransactionService transactionService) {
        this.transactionService = transactionService;
    }

    @GetMapping
    public Page<TransactionResponse> list(
            @RequestParam(required = false) Long portfolioId,
            @RequestParam(required = false) Long assetId,
            @RequestParam(required = false) TransactionType type,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @PageableDefault(size = 20, sort = "transactionDate", direction = Sort.Direction.DESC)
                    Pageable pageable) {
        return transactionService.listTransactions(portfolioId, assetId, type, from, to, pageable);
    }

    @GetMapping("/summary")
    public TransactionSummaryResponse summary(
            @RequestParam(required = false) Long portfolioId,
            @RequestParam(required = false) Long assetId,
            @RequestParam(required = false) TransactionType type,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {
        return transactionService.summarizeTransactions(portfolioId, assetId, type, from, to);
    }

    @GetMapping("/{transactionId}")
    public TransactionResponse get(@PathVariable Long transactionId) {
        return transactionService.getTransaction(transactionId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TransactionResponse create(@Valid @RequestBody CreateTransactionRequest request) {
        return transactionService.createTransaction(request);
    }

    @PutMapping("/{transactionId}")
    public TransactionResponse update(
            @PathVariable Long transactionId, @Valid @RequestBody UpdateTransactionRequest request) {
        return transactionService.updateTransaction(transactionId, request);
    }

    @DeleteMapping("/{transactionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long transactionId) {
        transactionService.deleteTransaction(transactionId);
    }
}
