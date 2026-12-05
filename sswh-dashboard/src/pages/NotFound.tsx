import { Link } from 'react-router-dom'
import { PagePlaceholder } from '../components/common/PagePlaceholder'

export function NotFound() {
  return (
    <>
      <PagePlaceholder
        description="The page you requested could not be found."
        title="Page not found"
      />
      <Link to="/">Return to dashboard</Link>
    </>
  )
}
