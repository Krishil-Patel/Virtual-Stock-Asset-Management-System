/** Shared API shapes (mirrors backend DTOs / Spring Data page JSON). */

export type HoldingAssetType = 'STOCK' | 'CRYPTO' | 'CASH' | 'OTHER'

export type TransactionType = 'BUY' | 'SELL' | 'DEPOSIT' | 'WITHDRAW' | 'TRANSFER' | 'FEE' | 'DIVIDEND'

export type UserRole = 'USER' | 'ANALYST' | 'ADMIN' | 'AUDITOR'

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED'

export type ReportType = 'DAILY' | 'WEEKLY' | 'CUSTOM'

export type ReportExportFormat = 'CSV' | 'PDF'

export type AlertRuleType =
  | 'ASSET_CONCENTRATION'
  | 'DAILY_PRICE_CHANGE'
  | 'PORTFOLIO_DROP'
  | 'UNUSUAL_TRANSACTION_SIZE'

export type AlertSeverity = 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'

export type AlertEventStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED' | 'DISMISSED'

export type AiQueryType =
  | 'DASHBOARD_SUMMARY'
  | 'WEEKLY_SUMMARY'
  | 'PORTFOLIO_EXPLANATION'
  | 'ALERT_EXPLANATION'
  | 'CONCENTRATION_RISK'
  | 'TOP_MOVERS'
  | 'TRANSACTION_ANOMALY'
  | 'REPORT_NARRATIVE'
  | 'COPILOT_GENERAL'

export type AiQueryStatus = 'SUCCESS' | 'FAILED' | 'RATE_LIMITED' | 'INVALID_INTENT'

/** Spring Data JSON page (subset used by the UI). */
export type SpringPage<T> = {
  content: T[]
  totalElements: number
  totalPages: number
  size: number
  number: number
  first?: boolean
  last?: boolean
  empty?: boolean
}

export type TokenResponse = {
  accessToken: string
  tokenType: string
  expiresInSeconds: number
}

export type UserResponse = {
  id: number
  email: string
  fullName: string
  role: UserRole
  status: UserStatus
  cognitoSubject: string | null
}

export type HoldingResponse = {
  id: number
  portfolioId: number
  assetId: number
  symbol: string
  assetName: string | null
  assetType: HoldingAssetType | null
  quantity: number | null
  averageCost: number | null
  currentPrice: number | null
  marketValue: number | null
  createdAt: string
  updatedAt: string
}

export type PortfolioResponse = {
  id: number
  userId: number
  name: string
  baseCurrency: string
  description: string | null
  leagueId: number | null
  createdAt: string
  updatedAt: string
}

export type LeagueStatus = 'DRAFT' | 'ACTIVE' | 'ENDED'

export type LeagueMembershipRole = 'OWNER' | 'MEMBER'

export type LeagueResponse = {
  id: number
  name: string
  description: string | null
  inviteCode: string
  startingBalance: number
  baseCurrency: string
  startsAt: string | null
  endsAt: string | null
  status: LeagueStatus
  createdByUserId: number
  createdAt: string
  updatedAt: string
}

export type LeagueMemberResponse = {
  userId: number
  fullName: string
  displayName: string | null
  role: LeagueMembershipRole
  joinedAt: string
  portfolioId: number
}

export type LeagueDetailResponse = {
  id: number
  name: string
  description: string | null
  inviteCode: string
  startingBalance: number
  baseCurrency: string
  startsAt: string | null
  endsAt: string | null
  status: LeagueStatus
  createdByUserId: number
  myPortfolioId: number
  tradingOpen: boolean
  createdAt: string
  updatedAt: string
  members: LeagueMemberResponse[]
}

export type LeaderboardRowResponse = {
  rank: number
  userId: number
  fullName: string
  displayName: string
  portfolioId: number
  totalValue: number
  returnPct: number | null
  baselineValue: number
  badges: string[]
}

export type LeagueActivityType = 'MEMBER_JOINED' | 'BOUGHT' | 'SOLD'

export type LeagueActivityResponse = {
  id: number
  leagueId: number
  actorUserId: number
  actorDisplayName: string
  eventType: LeagueActivityType
  symbol: string | null
  quantity: number | null
  totalAmount: number | null
  createdAt: string
}

export type WeeklyLeaderRowResponse = {
  rank: number
  userId: number
  displayName: string
  portfolioId: number
  weekReturnPct: number | null
  portfolioValueNow: number
}

export type MarketQuoteResponse = {
  priceUsd: number
  symbol: string
  assetType: HoldingAssetType
  fetchedAt: string
}

export type TransactionResponse = {
  id: number
  portfolioId: number
  assetId: number
  assetSymbol: string
  assetName: string | null
  assetType: HoldingAssetType | null
  type: TransactionType
  quantity: number | null
  unitPrice: number | null
  fee: number | null
  totalAmount: number | null
  transactionDate: string
  notes: string | null
  source: string | null
  createdAt: string
  updatedAt: string
}

/** GET /api/v1/market/news — Yahoo Finance RSS (backend). */
export type MarketNewsItemResponse = {
  title: string
  url: string
  publishedAt: string | null
  relatedSymbol: string | null
  source: string
}

export type MarketRefreshResponse = {
  assetsConsidered: number
  pricesApplied: number
  failures: number
  messages: string[]
}

export type DashboardSummaryResponse = {
  portfolioCount: number
  holdingCount: number
  transactionsLast30Days: number
  totalMarketValue: number | null
  totalCostBasis: number | null
  unrealizedPnl: number | null
  change1dPct: number | null
  change7dPct: number | null
  change30dPct: number | null
  /** Dollar mark-to-market move vs ~1 day ago (null if prior mark unavailable). */
  dailyPnlUsd: number | null
  /** Dollar move vs ~7 days ago. */
  weeklyPnlUsd: number | null
  /** Cash sleeve as % of total book. */
  cashReservePct: number | null
  cashReserveUsd: number | null
  /** 0–100 Herfindahl-style concentration (higher = more concentrated). */
  concentrationRiskScore: number | null
}

export type TransactionSummaryResponse = {
  rowCount: number
  inflows: number
  outflows: number
  feesTotal: number
  rowsWithFee: number
  largeNotionalCount: number
}

export type AdminHealthResponse = {
  api: string
  database: string
}

export type DashboardAllocationResponse = {
  byAssetType: { key: string; label: string; value: number; weightPct: number }[]
  topSymbols: { key: string; label: string; value: number; weightPct: number }[]
}

export type DashboardPerformanceResponse = {
  periods: { label: string; returnPct: number }[]
  methodologyNote: string | null
}

export type DashboardTopMoversResponse = {
  topGainers: {
    symbol: string
    assetName: string | null
    change24hPct: number | null
    marketValue: number | null
    assetType: string | null
  }[]
  topLosers: {
    symbol: string
    assetName: string | null
    change24hPct: number | null
    marketValue: number | null
    assetType: string | null
  }[]
}

export type DashboardPortfolioHistoryResponse = {
  points: { timestamp: string; value: number }[]
  methodologyNote: string | null
}

export type AlertEventResponse = {
  id: number
  ruleId: number
  portfolioId: number
  assetId: number
  assetSymbol: string
  severity: AlertSeverity
  title: string
  description: string | null
  status: AlertEventStatus
  triggeredAt: string
  aiExplanationText: string | null
  ruleType: AlertRuleType
}

export type AlertExplainResponse = {
  explanationText: string
  disclaimer: string
}

export type AlertRuleResponse = {
  id: number
  ruleType: AlertRuleType
  thresholdValue: number
  severity: AlertSeverity
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export type CreateAlertRuleBody = {
  ruleType: AlertRuleType
  thresholdValue: number
  severity: AlertSeverity
  enabled?: boolean
}

export type UpdateAlertRuleBody = {
  ruleType?: AlertRuleType
  thresholdValue?: number
  severity?: AlertSeverity
  enabled?: boolean
}

export type AiTextResponse = {
  text: string
  disclaimer: string
  model: string
  normalizedIntent: string
  queryType: AiQueryType
}

export type AiQueryHistoryItemResponse = {
  id: number
  queryType: AiQueryType
  userPrompt: string
  normalizedIntent: string
  modelName: string
  responsePreview: string
  status: AiQueryStatus
  createdAt: string
}

export type AiQueryHistoryDetailResponse = {
  id: number
  queryType: AiQueryType
  userPrompt: string
  normalizedIntent: string
  modelName: string
  responseText: string
  status: AiQueryStatus
  createdAt: string
}

export type ReportResponse = {
  id: number
  type: ReportType
  dateRangeStart: string | null
  dateRangeEnd: string | null
  exportFormat: ReportExportFormat
  summaryText: string | null
  fileKey: string | null
  createdAt: string
}

export type GenerateReportBody = {
  type: ReportType
  exportFormat?: ReportExportFormat
  includeAiCommentary: boolean
  dateRangeStart?: string
  dateRangeEnd?: string
}

export type ReportPresignedDownloadResponse = {
  url: string
  expiresAt: string
}

export type AssetOverviewResponse = {
  assetId: number
  symbol: string
  name: string | null
  type: HoldingAssetType
  lastPrice: number | null
  lastPriceAt: string | null
  change24hPct: number | null
  totalQuantity: number | null
  weightedAverageCost: number | null
  totalMarketValue: number | null
  unrealizedPnl: number | null
  pctOfUserBook: number | null
  positions: {
    portfolioId: number
    portfolioName: string
    quantity: number | null
    averageCost: number | null
    currentPrice: number | null
    marketValue: number | null
  }[]
}

export type AssetPriceHistoryResponse = {
  range: string
  points: { timestamp: string; priceUsd: number }[]
}

export type UserPreferencesResponse = {
  timezone: string
  displayCurrency: string
  emailNotificationsEnabled: boolean
  pushNotificationsEnabled: boolean
  alertDigestEnabled: boolean
}

export type AccountSettingsResponse = {
  profile: UserResponse
  preferences: UserPreferencesResponse
}

export type AdminSettingResponse = {
  key: string
  value: string
}

export type AuditEventAdminResponse = {
  id: number
  userId: number
  userEmail: string
  action: string
  entityType: string
  entityId: string | null
  metadata: string | null
  createdAt: string
}

export type PromptTemplateAdminResponse = {
  id: number
  templateKey: string
  displayName: string
  body: string
  active: boolean
  createdAt: string
  updatedAt: string
}

export type CreatePromptTemplateBody = {
  templateKey: string
  displayName: string
  body: string
  active?: boolean
}
