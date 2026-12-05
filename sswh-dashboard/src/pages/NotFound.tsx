import { Link } from 'react-router-dom'
import { PagePlaceholder } from '../components/common/PagePlaceholder'

export function NotFound() {
  return (
    <div
      style={{ padding: '3rem 1.5rem', maxWidth: '42rem', margin: '0 auto' }}
    >
      <PagePlaceholder
        description="The page you requested could not be found."
        title="Page not found"
      />
      <div style={{ display: 'flex', gap: '1rem', marginTop: '1.25rem' }}>
        <Link to="/">Return to home</Link>
        <Link to="/dashboard">Open dashboard</Link>
      </div>
    </div>
  )
}
