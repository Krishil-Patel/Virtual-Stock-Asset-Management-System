import type { LucideIcon } from 'lucide-react'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { memo, useId } from 'react'
import { Area, AreaChart, YAxis } from 'recharts'
import { TlResponsiveContainer } from '@/components/charts/TlResponsiveContainer'
import { chartSparklineGradient, chartSparklineStroke } from '@/lib/chartTheme'
import { Card } from './Card'
import './KpiCard.css'

function KpiCardInner({
  label,
  value,
  sublabel,
  trend,
  trendLabel,
  icon: Icon,
  sparkline,
}: {
  label: string
  value: string
  sublabel?: string
  trend?: 'up' | 'down' | 'flat'
  trendLabel?: string
  icon?: LucideIcon
  sparkline?: { v: number }[]
}) {
  const gradId = useId().replace(/:/g, '')
  const TrendIcon =
    trend === 'down' ? TrendingDown : trend === 'up' ? TrendingUp : null

  return (
    <Card className="tl-kpi tl-animate-in">
      {Icon ? <Icon className="tl-kpi__icon" size={18} strokeWidth={1.75} /> : null}
      <p className="tl-kpi__label">{label}</p>
      <p className="tl-kpi__value">{value}</p>
      {sublabel ? <p className="tl-micro">{sublabel}</p> : null}
      {trend && trendLabel ? (
        <div className="tl-kpi__meta">
          {TrendIcon ? (
            <span
              className={
                trend === 'up'
                  ? 'tl-kpi__trend--up'
                  : trend === 'down'
                    ? 'tl-kpi__trend--down'
                    : undefined
              }
            >
              <TrendIcon size={14} />
            </span>
          ) : null}
          <span
            className={
              trend === 'up'
                ? 'tl-kpi__trend--up'
                : trend === 'down'
                  ? 'tl-kpi__trend--down'
                  : 'tl-text-muted'
            }
          >
            {trendLabel}
          </span>
        </div>
      ) : null}
      {sparkline && sparkline.length > 0 ? (
        <div className="tl-kpi__spark tl-chart-box--sm">
          <TlResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkline} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={chartSparklineStroke}
                    stopOpacity={chartSparklineGradient.topOpacity}
                  />
                  <stop
                    offset="100%"
                    stopColor={chartSparklineStroke}
                    stopOpacity={chartSparklineGradient.bottomOpacity}
                  />
                </linearGradient>
              </defs>
              <YAxis hide domain={['dataMin', 'dataMax']} />
              <Area
                type="monotone"
                dataKey="v"
                stroke={chartSparklineStroke}
                strokeWidth={1.5}
                fill={`url(#${gradId})`}
                isAnimationActive={false}
              />
            </AreaChart>
          </TlResponsiveContainer>
        </div>
      ) : null}
    </Card>
  )
}

export const KpiCard = memo(KpiCardInner)
