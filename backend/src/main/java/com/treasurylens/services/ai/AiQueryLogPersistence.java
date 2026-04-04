package com.treasurylens.services.ai;

import com.treasurylens.entities.ai.AiQueryLog;
import com.treasurylens.repositories.ai.AiQueryLogRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AiQueryLogPersistence {

    private final AiQueryLogRepository aiQueryLogRepository;

    public AiQueryLogPersistence(AiQueryLogRepository aiQueryLogRepository) {
        this.aiQueryLogRepository = aiQueryLogRepository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void save(AiQueryLog log) {
        aiQueryLogRepository.save(log);
    }
}
