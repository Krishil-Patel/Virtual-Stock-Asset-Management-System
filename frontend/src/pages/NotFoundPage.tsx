import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'

export function NotFoundPage() {
  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        padding: '2rem',
        background: 'var(--tl-bg-base)',
      }}
    >
      <Card className="tl-animate-in" style={{ textAlign: 'center', maxWidth: 400 }}>
        <h1 className="tl-page-title">Page not found</h1>
        <p className="tl-body" style={{ marginTop: 8, fontSize: '0.875rem' }}>
          The route does not exist or was moved.
        </p>
        <Link to="/">
          <Button style={{ marginTop: 20 }}>Back to home</Button>
        </Link>
      </Card>
    </div>
  )
}
