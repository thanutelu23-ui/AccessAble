import { useEffect, useState } from 'react'
import { ArrowLeft, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/context.js'
import { apiRequest } from '../auth/api.js'
import AuthenticatedImage from '../components/AuthenticatedImage.jsx'
import SiteHeader from '../components/SiteHeader.jsx'

const issueLabels = {
  damaged_ramp: 'Damaged wheelchair ramp',
  blocked_footpath: 'Blocked footpath',
  broken_elevator: 'Broken elevator',
  inaccessible_entrance: 'Inaccessible entrance',
  missing_facility: 'Missing accessibility facility',
  other: 'Other accessibility issue',
}

function MyReportsPage() {
  const { token } = useAuth()
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    apiRequest('/reports/mine', { token })
      .then((result) => {
        if (active) setReports(result)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token])

  return (
    <div className="app-shell phase-shell">
      <a className="skip-link" href="#my-reports">Skip to your reports</a>
      <SiteHeader dashboard />
      <main className="phase-main" id="my-reports">
        <Link className="back-link" to="/dashboard"><ArrowLeft size={16} /> Back to dashboard</Link>
        <header className="phase-heading">
          <span className="section-kicker">YOUR CONTRIBUTIONS</span>
          <h1>My accessibility reports</h1>
          <p>Track review status and administrator comments for reports you submitted.</p>
        </header>
        <div className="phase-section-heading">
          <p>Reports are private to your account unless an administrator reviews them.</p>
          <Link className="button button-primary" to="/reports/new"><Plus size={17} /> New report</Link>
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {loading && <p className="places-loading" role="status">Loading your reports…</p>}
        {!loading && !error && reports.length === 0 && (
          <div className="empty-state">
            <h2>No reports yet</h2>
            <p>Share an accessibility barrier to help improve place information.</p>
            <Link className="text-link" to="/reports/new">Create your first report</Link>
          </div>
        )}
        {!loading && reports.length > 0 && (
          <div className="report-list">
            {reports.map((report) => (
              <article className="report-card" key={report.id}>
                <div className="report-card-heading">
                  <div>
                    <span className="section-kicker">{issueLabels[report.issue_type] ?? 'Accessibility issue'}</span>
                    <h2>Report #{report.id}</h2>
                  </div>
                  <span className={`report-status status-${report.status}`}>{report.status}</span>
                </div>
                <p className="report-description">{report.description}</p>
                <p className="report-location">
                  {[report.place_name, report.location_text, report.city].filter(Boolean).join(' · ') || 'No location details provided'}
                </p>
                <p className="report-date">Submitted {new Date(report.created_at).toLocaleString()}</p>
                {report.admin_comment && (
                  <div className="admin-comment">
                    <strong>Administrator update</strong>
                    <p>{report.admin_comment}</p>
                  </div>
                )}
                {report.has_photo && (
                  <AuthenticatedImage
                    className="report-photo"
                    path={`/reports/${report.id}/photo`}
                    token={token}
                    alt={`Photo attached to report ${report.id}`}
                  />
                )}
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

export default MyReportsPage
