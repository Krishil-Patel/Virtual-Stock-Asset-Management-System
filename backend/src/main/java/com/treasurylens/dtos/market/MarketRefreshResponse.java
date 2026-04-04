package com.treasurylens.dtos.market;

import java.util.List;

public record MarketRefreshResponse(
        int assetsConsidered, int pricesApplied, int failures, List<String> messages) {
}
