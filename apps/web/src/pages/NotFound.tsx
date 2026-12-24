import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <div className="page">
      <header className="page-head">
        <h1>No station at this address</h1>
        <p className="lead">The needle is calm and the page does not exist. Try the <Link to="/">hub</Link> or the <Link to="/museum">Museum</Link>.</p>
      </header>
    </div>
  )
}
