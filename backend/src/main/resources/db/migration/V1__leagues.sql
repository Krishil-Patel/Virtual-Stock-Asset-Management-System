CREATE TABLE leagues (
    id BIGSERIAL PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description VARCHAR(2000),
    invite_code VARCHAR(32) NOT NULL,
    starting_balance NUMERIC(36, 18) NOT NULL,
    base_currency VARCHAR(8) NOT NULL,
    starts_at TIMESTAMP WITH TIME ZONE,
    ends_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(32) NOT NULL,
    created_by_user_id BIGINT NOT NULL REFERENCES users (id)
);

CREATE UNIQUE INDEX idx_leagues_invite_code ON leagues (invite_code);
CREATE INDEX idx_leagues_created_by ON leagues (created_by_user_id);

ALTER TABLE portfolios ADD COLUMN league_id BIGINT NULL REFERENCES leagues (id);
CREATE INDEX idx_portfolios_league_id ON portfolios (league_id);

CREATE TABLE league_memberships (
    id BIGSERIAL PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    league_id BIGINT NOT NULL REFERENCES leagues (id),
    user_id BIGINT NOT NULL REFERENCES users (id),
    portfolio_id BIGINT NOT NULL UNIQUE REFERENCES portfolios (id),
    role VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL,
    baseline_value NUMERIC(36, 18) NOT NULL,
    joined_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uk_league_memberships_league_user UNIQUE (league_id, user_id)
);

CREATE INDEX idx_league_memberships_league_id ON league_memberships (league_id);
CREATE INDEX idx_league_memberships_user_id ON league_memberships (user_id);
