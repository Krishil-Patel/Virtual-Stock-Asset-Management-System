CREATE TABLE league_activity_events (
    id BIGSERIAL PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    league_id BIGINT NOT NULL REFERENCES leagues (id),
    actor_user_id BIGINT NOT NULL REFERENCES users (id),
    event_type VARCHAR(32) NOT NULL,
    symbol VARCHAR(64),
    quantity NUMERIC(36, 18),
    total_amount NUMERIC(36, 18),
    ledger_transaction_id BIGINT
);

CREATE INDEX idx_lae_league_id ON league_activity_events (league_id);
CREATE INDEX idx_lae_created_at ON league_activity_events (created_at);

ALTER TABLE league_memberships ADD COLUMN display_name VARCHAR(64);
