package com.treasurylens.services.ai;

import com.treasurylens.enums.ai.AiQueryType;
import org.springframework.stereotype.Component;

import java.util.Locale;

@Component
public class AiIntentClassifier {

    public AiQueryType classify(String userPrompt) {
        if (userPrompt == null || userPrompt.isBlank()) {
            return AiQueryType.COPILOT_GENERAL;
        }
        String p = userPrompt.toLowerCase(Locale.ROOT);
        if (containsAny(p, "concentration", "concentrated", "diversif")) {
            return AiQueryType.CONCENTRATION_RISK;
        }
        if (containsAny(p, "weekly", "week", "last 7 days")) {
            return AiQueryType.WEEKLY_SUMMARY;
        }
        if (containsAny(p, "alert", "triggered", "breach")) {
            return AiQueryType.ALERT_EXPLANATION;
        }
        if (containsAny(p, "gainer", "loser", "mover", "top mover")) {
            return AiQueryType.TOP_MOVERS;
        }
        if (containsAny(p, "transaction", "anomal", "unusual")) {
            return AiQueryType.TRANSACTION_ANOMALY;
        }
        if (containsAny(p, "dashboard", "summary", "overview", "portfolio value", "how am i doing")) {
            return AiQueryType.DASHBOARD_SUMMARY;
        }
        if (containsAny(p, "explain portfolio", "portfolio explain")) {
            return AiQueryType.PORTFOLIO_EXPLANATION;
        }
        return AiQueryType.COPILOT_GENERAL;
    }

    private static boolean containsAny(String p, String... words) {
        for (String w : words) {
            if (p.contains(w)) {
                return true;
            }
        }
        return false;
    }
}
