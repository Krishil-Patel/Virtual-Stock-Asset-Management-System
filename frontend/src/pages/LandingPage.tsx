import { Link } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  Brain,
  FileText,
  LayoutDashboard,
  Lock,
  Server,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import './LandingPage.css'

export function LandingPage() {
  return (
    <div className="tl-landing">
      <div className="tl-landing__nav-shell">
        <header className="tl-landing__nav">
          <span className="tl-landing__brand">TreasuryLens AI</span>
          <div className="tl-landing__nav-links">
            <Link to="/login">Sign in</Link>
            <Link to="/signup">
              <Button size="sm">Create account</Button>
            </Link>
          </div>
        </header>
      </div>

      <section className="tl-landing__hero">
        <div className="tl-landing__hero-bg" aria-hidden />
        <div className="tl-landing__grid" aria-hidden />
        <div className="tl-landing__hero-inner">
          <div>
            <p className="tl-landing__eyebrow">Institutional-grade · AI-enhanced</p>
            <h1 className="tl-display">
              The command center for treasury, risk, and executive analytics
            </h1>
            <p className="tl-body" style={{ marginTop: '1.25rem', maxWidth: '34rem' }}>
              Premium dark workspace blending portfolio intelligence, alert operations, and
              copilot-grade AI — built for clarity and speed, not trading-floor noise.
            </p>
            <div className="tl-landing__actions">
              <Link to="/app/dashboard">
                <Button size="lg">Open dashboard</Button>
              </Link>
              <Link to="/signup">
                <Button variant="secondary" size="lg">
                  Request access
                </Button>
              </Link>
            </div>
          </div>
          <div className="tl-landing__mock tl-animate-in" aria-hidden>
            <div className="tl-landing__mock-float tl-landing__mock-float--1">
              <strong className="tl-num" style={{ color: 'var(--tl-text-primary)' }}>
                $24.8M
              </strong>
              <div className="tl-micro">Total AUM</div>
            </div>
            <div className="tl-landing__mock-float tl-landing__mock-float--2">
              <span className="tl-gain tl-num">+1.2%</span>
              <div className="tl-micro">7D performance</div>
            </div>
            <div className="tl-landing__hero-chart">
              <svg width="100%" height="100%" viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden>
                <defs>
                  <linearGradient id="tl-landing-lg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M0,140 Q80,120 160,130 T320,90 T400,70 L400,200 L0,200 Z"
                  fill="url(#tl-landing-lg)"
                />
                <path
                  className="tl-landing__chart-stroke tl-landing__chart-stroke--draw"
                  d="M0,140 Q80,120 160,130 T320,90 T400,70"
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="2"
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray={1}
                  strokeDashoffset={1}
                />
              </svg>
            </div>
            <div className="tl-landing__mock-ai">
              <strong style={{ color: 'var(--tl-info)' }}>AI summary</strong>
              <p style={{ margin: '0.35rem 0 0' }}>
                Cash runway stable; concentration in equities ticked up 0.4pp — review tech sleeve.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="tl-landing__trust" aria-labelledby="tl-landing-trust-title">
        <h2 id="tl-landing-trust-title" className="tl-visually-hidden">
          Security and operations
        </h2>
        <ul className="tl-landing__trust-list">
          <li>
            <Lock size={18} strokeWidth={1.75} aria-hidden />
            <span>HTTPS sessions; JWT access tokens</span>
          </li>
          <li>
            <ShieldCheck size={18} strokeWidth={1.75} aria-hidden />
            <span>Role-based access and audit-ready workflows</span>
          </li>
          <li>
            <Server size={18} strokeWidth={1.75} aria-hidden />
            <span>Deploy in your environment — you control the data boundary</span>
          </li>
        </ul>
      </section>

      <section className="tl-landing__previews" aria-labelledby="tl-landing-previews-title">
        <div className="tl-landing__section-head">
          <h2 id="tl-landing-previews-title" className="tl-landing__section-title">
            Platform capabilities
          </h2>
          <p className="tl-landing__section-sub">
            Dashboard intelligence, alert workflows, and executive reporting — in one premium workspace.
          </p>
        </div>
        <div className="tl-landing__preview-grid">
          <article className="tl-landing__preview-card">
            <div className="tl-landing__preview-icon" style={{ color: 'var(--tl-accent)' }}>
              <LayoutDashboard size={22} strokeWidth={1.75} aria-hidden />
            </div>
            <h3>Live command center</h3>
            <p>KPI rhythm, portfolio trend, allocation by sleeve, movers, and open alerts — optimized for at-a-glance oversight.</p>
            <ul className="tl-landing__preview-list">
              <li>Multi-window performance vs. modeled paths</li>
              <li>Allocation and concentration at book level</li>
              <li>Recent ledger activity surfaced inline</li>
            </ul>
          </article>
          <article className="tl-landing__preview-card">
            <div className="tl-landing__preview-icon" style={{ color: 'var(--tl-warning)' }}>
              <Bell size={22} strokeWidth={1.75} aria-hidden />
            </div>
            <h3>Alert operations</h3>
            <p>Severity-aware events with acknowledgment paths and AI-assisted explanations when you need narrative context.</p>
            <ul className="tl-landing__preview-list">
              <li>Open / acknowledged / resolved lifecycle</li>
              <li>Rules tied to portfolios and instruments</li>
              <li>Command-center handoff from the dashboard</li>
            </ul>
          </article>
          <article className="tl-landing__preview-card">
            <div className="tl-landing__preview-icon" style={{ color: 'var(--tl-teal)' }}>
              <FileText size={22} strokeWidth={1.75} aria-hidden />
            </div>
            <h3>Executive reporting</h3>
            <p>Generate structured packs with optional AI commentary — export-ready for boards and treasury committees.</p>
            <ul className="tl-landing__preview-list">
              <li>Daily, weekly, and custom date windows</li>
              <li>PDF or CSV export pipelines</li>
              <li>History of generated artifacts</li>
            </ul>
          </article>
        </div>
      </section>

      <section className="tl-landing__features" aria-labelledby="tl-landing-features-title">
        <div className="tl-landing__section-head tl-landing__section-head--features">
          <h2 id="tl-landing-features-title" className="tl-landing__section-title">
            Why teams choose TreasuryLens
          </h2>
          <p className="tl-landing__section-sub">
            Designed to feel like institutional software — calm, precise, and data-rich.
          </p>
        </div>
        <div className="tl-landing__features-grid">
        <Card hover className="tl-landing__feature">
          <BarChart3 size={22} color="var(--tl-accent)" strokeWidth={1.75} />
          <h3>Executive dashboards</h3>
          <p>KPI rhythm, performance curves, and allocation views tuned for board-ready clarity.</p>
        </Card>
        <Card hover className="tl-landing__feature">
          <Brain size={22} color="var(--tl-teal)" strokeWidth={1.75} />
          <h3>Alert &amp; risk intelligence</h3>
          <p>Severity-aware alerts with explainability hooks and operational follow-through.</p>
        </Card>
        <Card hover className="tl-landing__feature">
          <Sparkles size={22} color="var(--tl-info)" strokeWidth={1.75} />
          <h3>AI copilot workspace</h3>
          <p>Natural-language summaries, saved prompts, and context from your live book.</p>
        </Card>
        <Card hover className="tl-landing__feature">
          <ShieldCheck size={22} color="var(--tl-success)" strokeWidth={1.75} />
          <h3>Secure operations</h3>
          <p>Audit trails, admin controls, and an aesthetic that signals trust — not hype.</p>
        </Card>
        </div>
      </section>

      <section className="tl-landing__cta" aria-labelledby="tl-landing-cta-title">
        <div className="tl-landing__cta-inner">
          <div>
            <h2 id="tl-landing-cta-title" className="tl-landing__cta-title">
              Ready to run a tighter book?
            </h2>
            <p className="tl-landing__cta-sub">
              Open the dashboard with your workspace credentials, or start with a demo account from sign-in.
            </p>
          </div>
          <div className="tl-landing__cta-actions">
            <Link to="/app/dashboard">
              <Button size="lg">Open dashboard</Button>
            </Link>
            <Link to="/login">
              <Button variant="secondary" size="lg">
                Sign in
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <footer className="tl-landing__footer">
        <div className="tl-landing__footer-inner">
          <div className="tl-landing__footer-brand">
            <span className="tl-landing__footer-name">TreasuryLens AI</span>
            <p className="tl-micro" style={{ margin: '0.35rem 0 0', maxWidth: '20rem' }}>
              Premium dark analytics for treasury, risk, and executive stakeholders.
            </p>
          </div>
          <nav className="tl-landing__footer-nav" aria-label="Footer">
            <Link to="/app/dashboard">Dashboard</Link>
            <Link to="/login">Sign in</Link>
            <Link to="/signup">Create account</Link>
          </nav>
        </div>
        <p className="tl-micro tl-landing__footer-copy">
          © {new Date().getFullYear()} TreasuryLens AI · Analytics &amp; treasury operations
        </p>
      </footer>
    </div>
  )
}
