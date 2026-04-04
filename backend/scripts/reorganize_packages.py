#!/usr/bin/env python3
"""
One-shot package reorganization (already applied in this repo).

Do not re-run: source paths no longer exist. For new splits, use as a template only.
After any similar move, run: python3 backend/scripts/add_missing_imports.py
"""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JAVA_MAIN = ROOT / "src/main/java/com/treasurylens"
JAVA_TEST = ROOT / "src/test/java/com/treasurylens"

# (relative_path_under_treasurylens, new_package_suffix)
# new_package = "com.treasurylens." + suffix (no trailing class name)
MOVES: list[tuple[str, str]] = []

def add(rel: str, pkg: str) -> None:
    MOVES.append((rel, pkg))


# --- config ---
add("config/DotenvLoader.java", "config.app")
add("config/GlobalExceptionHandler.java", "config.app")
add("config/SecurityConfig.java", "config.security")
add("config/JwtDecoderConfig.java", "config.security")
add("config/MarketDataClientConfig.java", "config.marketdata")
add("config/MarketDataProperties.java", "config.marketdata")
add("config/ReportProperties.java", "config.report")
add("config/LocalReportStorageConfiguration.java", "config.report")
add("config/S3ReportStorageConfiguration.java", "config.report")
add("config/S3BucketConfiguredCondition.java", "config.report")
add("config/GeminiProperties.java", "config.ai")
add("config/PromptTemplateLocalSeed.java", "config.ai")
add("config/LocalDevDemoDataInitializer.java", "config.dev")
add("config/LocalDevUserInitializer.java", "config.dev")

# --- controllers ---
add("controllers/AccountController.java", "controllers.account")
add("controllers/AdminController.java", "controllers.admin")
add("controllers/AiController.java", "controllers.ai")
add("controllers/AlertsController.java", "controllers.alert")
add("controllers/AlertRulesController.java", "controllers.alert")
add("controllers/AssetController.java", "controllers.asset")
add("controllers/AuthController.java", "controllers.auth")
add("controllers/DevAuthController.java", "controllers.auth")
add("controllers/DashboardController.java", "controllers.dashboard")
add("controllers/HoldingController.java", "controllers.holding")
add("controllers/MarketDataController.java", "controllers.market")
add("controllers/MarketNewsController.java", "controllers.market")
add("controllers/PortfolioController.java", "controllers.portfolio")
add("controllers/ReportController.java", "controllers.report")
add("controllers/TransactionController.java", "controllers.transaction")

# --- dtos ---
add("dtos/AccountSettingsResponse.java", "dtos.account")
add("dtos/AdminHealthResponse.java", "dtos.admin")
add("dtos/AdminSettingResponse.java", "dtos.admin")
add("dtos/AdminSettingsUpdateRequest.java", "dtos.admin")
add("dtos/AuditEventAdminResponse.java", "dtos.admin")
add("dtos/CreatePromptTemplateRequest.java", "dtos.admin")
add("dtos/PromptTemplateAdminResponse.java", "dtos.admin")
add("dtos/UpdatePromptTemplateRequest.java", "dtos.admin")
add("dtos/AiQueryHistoryDetailResponse.java", "dtos.ai")
add("dtos/AiQueryHistoryItemResponse.java", "dtos.ai")
add("dtos/AiTextResponse.java", "dtos.ai")
add("dtos/CopilotQueryRequest.java", "dtos.ai")
add("dtos/AlertEventResponse.java", "dtos.alert")
add("dtos/AlertExplainResponse.java", "dtos.alert")
add("dtos/AlertRuleResponse.java", "dtos.alert")
add("dtos/CreateAlertRuleRequest.java", "dtos.alert")
add("dtos/UpdateAlertRuleRequest.java", "dtos.alert")
add("dtos/AssetOverviewResponse.java", "dtos.asset")
add("dtos/AssetPositionRowResponse.java", "dtos.asset")
add("dtos/AssetPriceHistoryResponse.java", "dtos.asset")
add("dtos/AssetPricePointResponse.java", "dtos.asset")
add("dtos/RegisterRequest.java", "dtos.auth")
add("dtos/TokenResponse.java", "dtos.auth")
add("dtos/DevTokenRequest.java", "dtos.auth")
add("dtos/DashboardAllocationResponse.java", "dtos.dashboard")
add("dtos/DashboardPerformanceResponse.java", "dtos.dashboard")
add("dtos/DashboardPortfolioHistoryResponse.java", "dtos.dashboard")
add("dtos/DashboardSummaryResponse.java", "dtos.dashboard")
add("dtos/DashboardTopMoversResponse.java", "dtos.dashboard")
add("dtos/CreateHoldingRequest.java", "dtos.holding")
add("dtos/HoldingResponse.java", "dtos.holding")
add("dtos/UpdateHoldingRequest.java", "dtos.holding")
add("dtos/MarketNewsItemResponse.java", "dtos.market")
add("dtos/MarketRefreshResponse.java", "dtos.market")
add("dtos/CreatePortfolioRequest.java", "dtos.portfolio")
add("dtos/PortfolioResponse.java", "dtos.portfolio")
add("dtos/UpdatePortfolioRequest.java", "dtos.portfolio")
add("dtos/GenerateReportRequest.java", "dtos.report")
add("dtos/ReportPresignedDownloadResponse.java", "dtos.report")
add("dtos/ReportResponse.java", "dtos.report")
add("dtos/CreateTransactionRequest.java", "dtos.transaction")
add("dtos/TransactionResponse.java", "dtos.transaction")
add("dtos/TransactionSummaryResponse.java", "dtos.transaction")
add("dtos/UpdateTransactionRequest.java", "dtos.transaction")
add("dtos/UpdateProfileRequest.java", "dtos.user")
add("dtos/UpdateUserPreferencesRequest.java", "dtos.user")
add("dtos/UserPreferencesResponse.java", "dtos.user")
add("dtos/UserResponse.java", "dtos.user")

# --- entities (base unchanged path but package already entities.base) ---
add("entities/AiQueryLog.java", "entities.ai")
add("entities/AlertEvent.java", "entities.alert")
add("entities/AlertRule.java", "entities.alert")
add("entities/Asset.java", "entities.asset")
add("entities/PriceSnapshot.java", "entities.asset")
add("entities/AuditEvent.java", "entities.audit")
add("entities/Holding.java", "entities.holding")
add("entities/LedgerTransaction.java", "entities.ledger")
add("entities/Portfolio.java", "entities.portfolio")
add("entities/Report.java", "entities.report")
add("entities/PromptTemplate.java", "entities.settings")
add("entities/SystemSetting.java", "entities.settings")
add("entities/UserSettings.java", "entities.settings")
add("entities/User.java", "entities.user")

# --- enums ---
add("enums/AiQueryStatus.java", "enums.ai")
add("enums/AiQueryType.java", "enums.ai")
add("enums/AlertEventStatus.java", "enums.alert")
add("enums/AlertRuleType.java", "enums.alert")
add("enums/AlertSeverity.java", "enums.alert")
add("enums/AssetType.java", "enums.asset")
add("enums/ReportExportFormat.java", "enums.report")
add("enums/ReportType.java", "enums.report")
add("enums/TransactionType.java", "enums.transaction")
add("enums/UserRole.java", "enums.user")
add("enums/UserStatus.java", "enums.user")

# --- repositories ---
add("repositories/AiQueryLogRepository.java", "repositories.ai")
add("repositories/AlertEventRepository.java", "repositories.alert")
add("repositories/AlertRuleRepository.java", "repositories.alert")
add("repositories/AssetRepository.java", "repositories.asset")
add("repositories/PriceSnapshotRepository.java", "repositories.asset")
add("repositories/AuditEventRepository.java", "repositories.audit")
add("repositories/HoldingRepository.java", "repositories.holding")
add("repositories/LedgerTransactionRepository.java", "repositories.ledger")
add("repositories/PortfolioRepository.java", "repositories.portfolio")
add("repositories/ReportRepository.java", "repositories.report")
add("repositories/ReportSpecifications.java", "repositories.report")
add("repositories/PromptTemplateRepository.java", "repositories.settings")
add("repositories/SystemSettingRepository.java", "repositories.settings")
add("repositories/UserSettingsRepository.java", "repositories.settings")
add("repositories/UserRepository.java", "repositories.user")

# --- services ---
add("services/AccountService.java", "services.account")
add("services/AdminService.java", "services.admin")
add("services/AiService.java", "services.ai")
add("services/AiQueryLogPersistence.java", "services.ai")
add("services/AlertEvaluationService.java", "services.alert")
add("services/AlertEventService.java", "services.alert")
add("services/AlertRuleService.java", "services.alert")
add("services/AssetService.java", "services.asset")
add("services/AuditService.java", "services.audit")
add("services/AuthService.java", "services.auth")
add("services/LocalJwtIssuer.java", "services.auth")
add("services/DashboardService.java", "services.dashboard")
add("services/HoldingService.java", "services.holding")
add("services/MarketNewsService.java", "services.marketdata")
add("services/PortfolioService.java", "services.portfolio")
add("services/ReportService.java", "services.report")
add("services/TransactionService.java", "services.transaction")
add("services/UserSettingsService.java", "services.user")

add("services/reports/ReportFileStorage.java", "services.report")
add("services/reports/ReportPdfRenderer.java", "services.report")
add("services/reports/LocalReportFileStorage.java", "services.report")
add("services/reports/S3ReportFileStorage.java", "services.report")

# marketdata -> services.marketdata
for name in (
    "CoinGeckoClient.java",
    "CoinGeckoIdResolver.java",
    "FinnhubStockClient.java",
    "MarketDataScheduler.java",
    "MarketPriceRefreshService.java",
    "YahooFinanceChartClient.java",
    "YahooFinanceNewsRssClient.java",
):
    add(f"marketdata/{name}", "services.marketdata")

# ai integration -> services.ai
for name in ("AiIntentClassifier.java", "AiRateLimiter.java", "GeminiClient.java", "PromptLoader.java"):
    add(f"ai/{name}", "services.ai")

# common + security -> utils / config
add("common/AdminRoleExpressions.java", "utils.security")
add("security/DevRegistrationRateLimiter.java", "config.security")


def class_from_file(rel: str) -> str:
    return Path(rel).stem


def build_import_map() -> dict[str, str]:
    """Old fully-qualified name -> new fully-qualified name for moved top-level types."""
    m: dict[str, str] = {}
    for rel, pkg in MOVES:
        cls = class_from_file(rel)
        old_parts = rel.replace(".java", "").split("/")
        if old_parts[0] == "services" and old_parts[1] == "reports":
            old_pkg = "com.treasurylens.services.reports"
        else:
            old_pkg = "com.treasurylens." + "/".join(old_parts[:-1]).replace("/", ".")
        new_pkg = "com.treasurylens." + pkg.replace(".", ".")
        old_fqn = f"{old_pkg}.{cls}"
        new_fqn = f"{new_pkg}.{cls}"
        m[old_fqn] = new_fqn
    return m


PACKAGE_LINE = re.compile(r"^package\s+([\w.]+)\s*;", re.MULTILINE)


def main() -> None:
    import_map = build_import_map()
    # Apply longest-first replacement for any remaining FQNs in non-import lines (rare)
    sorted_old = sorted(import_map.keys(), key=len, reverse=True)

    # Move files
    for rel, pkg_suffix in MOVES:
        src = JAVA_MAIN / rel
        if not src.exists():
            raise SystemExit(f"Missing source: {src}")
        cls = class_from_file(rel)
        dest_dir = JAVA_MAIN / pkg_suffix.replace(".", "/")
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest = dest_dir / f"{cls}.java"
        new_pkg = "com.treasurylens." + pkg_suffix
        text = src.read_text(encoding="utf-8")
        text = PACKAGE_LINE.sub(f"package {new_pkg};", text, count=1)
        dest.write_text(text, encoding="utf-8")
        src.unlink()

    # Remove empty dirs (deepest first)
    dirs = [p for p in JAVA_MAIN.rglob("*") if p.is_dir()]
    for p in sorted(dirs, key=lambda x: len(x.parts), reverse=True):
        try:
            if not any(p.iterdir()):
                p.rmdir()
        except OSError:
            pass

    # Rewrite all Java files (imports + any fully qualified references in code)
    for root in (JAVA_MAIN, JAVA_TEST):
        if not root.exists():
            continue
        for path in root.rglob("*.java"):
            text = path.read_text(encoding="utf-8")
            orig = text
            for old_fqn, new_fqn in import_map.items():
                text = text.replace(f"import {old_fqn};", f"import {new_fqn};")
                text = text.replace(f"import static {old_fqn}.", f"import static {new_fqn}.")
            # Body references like com.treasurylens.entities.User
            for old_fqn in sorted_old:
                new_fqn = import_map[old_fqn]
                text = text.replace(old_fqn, new_fqn)
            if text != orig:
                path.write_text(text, encoding="utf-8")


if __name__ == "__main__":
    main()
