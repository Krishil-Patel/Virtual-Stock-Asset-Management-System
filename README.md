# Virtual Stock Asset Management System

Full-stack application for tracking and exploring stock and crypto holdings, with an AI-assisted dashboard and league-style features. The codebase uses the internal product name **TreasuryLens** for packages and configuration.

## Repository layout

| Path | Description |
|------|-------------|
| `backend/` | Spring Boot 3 API (Java 17), JPA, Flyway, OAuth2 resource server (Amazon Cognito JWTs in secured environments) |
| `frontend/` | React 19 + TypeScript + Vite SPA |
| `deployment/aws/` | AWS CDK (VPC endpoints, Aurora, Cognito, ECS/Fargate, ALB/NLB, etc.) |

## Prerequisites

- **JDK 17** for the backend
- **Node.js** (current LTS recommended) for the frontend
- **PostgreSQL** when not using the in-memory H2 profile (e.g. `dev` / production-style runs)

## Local development

### Backend

From `backend/`:

1. Copy environment template and adjust values:

   ```bash
   cp .env.example .env
   ```

2. Use the in-memory H2 database and minimal auth wiring by activating the `local` profile (see `application-local.yml`). Example:

   ```bash
   export SPRING_PROFILES_ACTIVE=local
   ./mvnw spring-boot:run
   ```

   The API listens on **port 8080** by default (`SERVER_PORT` overrides this).

3. Run tests:

   ```bash
   ./mvnw test
   ```

### Frontend

From `frontend/`:

1. Copy environment template:

   ```bash
   cp .env.example .env
   ```

2. Point `VITE_API_BASE_URL` at your API (default in the template is `http://localhost:8080`). For Cognito-backed sign-in, set `VITE_COGNITO_AUTHORITY` and `VITE_COGNITO_CLIENT_ID` to match your user pool app client.

3. Install and start the dev server:

   ```bash
   npm install
   npm run dev
   ```

   Vite typically serves the app at **http://localhost:5173**.

## Configuration notes

- **Authentication**: Cognito JWT validation can be toggled via `AUTH_ENABLED` and related Cognito settings; local defaults often disable strict JWT checks for faster iteration. See `backend/.env.example` and Spring profiles under `backend/src/main/resources/`.
- **Market data / AI**: Optional API keys and feature flags are documented in `backend/.env.example`. Never commit real secrets; use `.env` locally (gitignored).
- **Database**: Flyway migrations live in `backend/src/main/resources/db/migration/`.

## AWS deployment

Infrastructure-as-code and stack notes are under `deployment/aws/`. Start with `deployment/aws/README.md` for CDK layout and deployment order.

## Disclaimer

This software is for educational and decision-support use. It is not financial, tax, or legal advice. Markets involve risk; verify any data against primary sources and consult a qualified professional when appropriate.
