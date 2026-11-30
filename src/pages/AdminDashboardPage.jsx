import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Check, Save, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/context.js'
import { apiRequest } from '../auth/api.js'
import AuthenticatedImage from '../components/AuthenticatedImage.jsx'
import SiteHeader from '../components/SiteHeader.jsx'
import { categoryLabels, facilityLabels } from '../utils/places.js'

const issueLabels = {
  damaged_ramp: 'Damaged wheelchair ramp',
  blocked_footpath: 'Blocked footpath',
  broken_elevator: 'Broken elevator',
  inaccessible_entrance: 'Inaccessible entrance',
  missing_facility: 'Missing accessibility facility',
  other: 'Other accessibility issue',
}

const emptyPlace = () => ({
  slug: '',
  name: '',
  category: 'hospital',
  city: '',
  state: 'Telangana',
  address: '',
  description: '',
  facilities: Object.fromEntries(Object.keys(facilityLabels).map((key) => [key, false])),
  verification_status: 'unverified',
  latitude: '',
  longitude: '',
})

function AdminDashboardPage() {
  const { token } = useAuth()
  const [reports, setReports] = useState([])
  const [places, setPlaces] = useState([])
  const [reportFilter, setReportFilter] = useState('all')
  const [comments, setComments] = useState({})
  const [facilityChanges, setFacilityChanges] = useState({})
  const [placeForm, setPlaceForm] = useState(emptyPlace)
  const [editingPlaceId, setEditingPlaceId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busyAction, setBusyAction] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    const reportPath = reportFilter === 'all'
      ? '/admin/reports'
      : `/admin/reports?status=${encodeURIComponent(reportFilter)}`
    Promise.all([
      apiRequest(reportPath, { token }),
      apiRequest('/places'),
    ])
      .then(([reportResult, placeResult]) => {
        if (!active) return
        setReports(reportResult)
        setPlaces(placeResult)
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
  }, [reportFilter, token])

  const pendingCount = useMemo(
    () => reports.filter((report) => report.status === 'pending').length,
    [reports],
  )

  function setPlaceField(field, value) {
    setPlaceForm((current) => ({ ...current, [field]: value }))
  }

  function beginEdit(place) {
    setEditingPlaceId(place.id)
    setPlaceForm({
      slug: place.slug,
      name: place.name,
      category: place.category,
      city: place.city,
      state: place.state,
      address: place.address,
      description: place.description,
      facilities: Object.fromEntries(
        Object.keys(facilityLabels).map((key) => [
          key,
          place.available_facilities.includes(key),
        ]),
      ),
      verification_status: place.verification_status === 'verified' ? 'verified' : 'unverified',
      latitude: place.latitude ?? '',
      longitude: place.longitude ?? '',
    })
    setNotice('')
    setError('')
  }

  function clearPlaceForm() {
    setEditingPlaceId(null)
    setPlaceForm(emptyPlace())
  }

  async function reviewReport(report, nextStatus) {
    setError('')
    setNotice('')
    setBusyAction(`report-${report.id}`)
    try {
      const updated = await apiRequest(`/admin/reports/${report.id}`, {
        method: 'PATCH',
        token,
        body: {
          status: nextStatus,
          comment: comments[report.id] ?? '',
          facility_key: nextStatus === 'verified'
            ? facilityChanges[report.id]?.key || null
            : null,
          facility_available: nextStatus === 'verified'
            && facilityChanges[report.id]?.key
            ? facilityChanges[report.id].available === 'true'
            : null,
        },
      })
      setReports((current) => current.map((item) => (item.id === report.id ? updated : item)))
      if (nextStatus === 'verified' && facilityChanges[report.id]?.key) {
        setPlaces(await apiRequest('/places'))
      }
      setNotice(`Report #${report.id} updated to ${nextStatus}.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyAction('')
    }
  }

  async function savePlace(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusyAction('place')
    const payload = {
      ...placeForm,
      latitude: placeForm.latitude === '' ? null : Number(placeForm.latitude),
      longitude: placeForm.longitude === '' ? null : Number(placeForm.longitude),
    }
    try {
      const saved = await apiRequest(
        editingPlaceId ? `/admin/places/${editingPlaceId}` : '/admin/places',
        {
          method: editingPlaceId ? 'PUT' : 'POST',
          token,
          body: payload,
        },
      )
      setPlaces((current) => {
        const updated = editingPlaceId
          ? current.map((place) => (place.id === saved.id ? saved : place))
          : [...current, saved]
        return updated.sort((first, second) => first.name.localeCompare(second.name))
      })
      setNotice(`${saved.name} saved. Its score was recalculated from the submitted facilities.`)
      clearPlaceForm()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyAction('')
    }
  }

  return (
    <div className="app-shell phase-shell">
      <a className="skip-link" href="#admin-dashboard">Skip to administrator dashboard</a>
      <SiteHeader dashboard />
      <main className="phase-main" id="admin-dashboard">
        <Link className="back-link" to="/dashboard"><ArrowLeft size={16} /> Back to dashboard</Link>
        <header className="phase-heading">
          <span className="section-kicker">ACCESSABLe ADMINISTRATION</span>
          <h1>Review reports and place information</h1>
          <p>Changes are saved to SQLite. Place scores are recalculated from facilities on every response.</p>
        </header>
        <p className="phase-warning" role="note">
          Only accounts allow-listed in <code>ACCESSABLE_ADMIN_EMAILS</code> can use these API operations. Confirm submitted reports before marking them verified.
        </p>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {notice && <p className="phase-status" role="status">{notice}</p>}

        <section className="admin-section" aria-labelledby="admin-reports-title">
          <div className="phase-section-heading">
            <div>
              <h2 id="admin-reports-title">Issue reports</h2>
              <p>{pendingCount} pending in the current view</p>
            </div>
            <label className="admin-filter">
              <span>Filter status</span>
              <select value={reportFilter} onChange={(event) => {
                setLoading(true)
                setError('')
                setReportFilter(event.target.value)
              }}>
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="verified">Verified</option>
                <option value="rejected">Rejected</option>
              </select>
            </label>
          </div>
          {loading && <p className="places-loading" role="status">Loading administrator data…</p>}
          {!loading && reports.length === 0 && <p className="empty-state">No reports in this view.</p>}
          <div className="admin-report-list">
            {reports.map((report) => (
              <article className="report-card admin-report-card" key={report.id}>
                <div className="report-card-heading">
                  <div>
                    <span className="section-kicker">{issueLabels[report.issue_type] ?? 'Accessibility issue'}</span>
                    <h3>Report #{report.id} · {report.reporter_name}</h3>
                    <p className="reporter-email">{report.reporter_email}</p>
                  </div>
                  <span className={`report-status status-${report.status}`}>{report.status}</span>
                </div>
                <p className="report-description">{report.description}</p>
                <p className="report-location">
                  {[report.place_name, report.location_text, report.city].filter(Boolean).join(' · ') || 'No location details provided'}
                  {report.latitude !== null && report.longitude !== null
                    ? ` · ${report.latitude.toFixed(5)}, ${report.longitude.toFixed(5)}`
                    : ''}
                </p>
                <p className="report-date">Submitted {new Date(report.created_at).toLocaleString()}</p>
                {report.has_photo && (
                  <AuthenticatedImage
                    className="report-photo"
                    path={`/reports/${report.id}/photo`}
                    token={token}
                    alt={`Photo attached to report ${report.id}`}
                  />
                )}
                <label className="admin-comment-field">
                  <span>Administrator comment</span>
                  <textarea
                    rows={2}
                    maxLength={2000}
                    value={comments[report.id] ?? report.admin_comment ?? ''}
                    onChange={(event) => setComments((current) => ({
                      ...current,
                      [report.id]: event.target.value,
                    }))}
                    placeholder="Add a review note for the reporter"
                  />
                </label>
                {report.place_id && (
                  <div className="admin-facility-update">
                    <strong>Optional verified place update</strong>
                    <p>Only choose a facility if this report verifies its availability.</p>
                    <div className="form-grid-two">
                      <label>
                        <span>Facility</span>
                        <select
                          value={facilityChanges[report.id]?.key ?? ''}
                          onChange={(event) => setFacilityChanges((current) => ({
                            ...current,
                            [report.id]: {
                              key: event.target.value,
                              available: current[report.id]?.available ?? 'true',
                            },
                          }))}
                        >
                          <option value="">Do not change place facilities</option>
                          {Object.entries(facilityLabels).map(([key, label]) => (
                            <option value={key} key={key}>{label}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        <span>Verified availability</span>
                        <select
                          value={facilityChanges[report.id]?.available ?? 'true'}
                          disabled={!facilityChanges[report.id]?.key}
                          onChange={(event) => setFacilityChanges((current) => ({
                            ...current,
                            [report.id]: {
                              ...current[report.id],
                              key: current[report.id]?.key ?? '',
                              available: event.target.value,
                            },
                          }))}
                        >
                          <option value="true">Available</option>
                          <option value="false">Not available</option>
                        </select>
                      </label>
                    </div>
                  </div>
                )}
                <div className="admin-actions">
                  <button
                    className="button button-primary"
                    type="button"
                    disabled={busyAction === `report-${report.id}` || report.status === 'verified'}
                    onClick={() => reviewReport(report, 'verified')}
                  >
                    <Check size={16} aria-hidden="true" /> Verify report
                  </button>
                  <button
                    className="button button-secondary reject-button"
                    type="button"
                    disabled={busyAction === `report-${report.id}` || report.status === 'rejected'}
                    onClick={() => reviewReport(report, 'rejected')}
                  >
                    <X size={16} aria-hidden="true" /> Reject report
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="admin-section" aria-labelledby="admin-places-title">
          <div className="phase-section-heading">
            <div>
              <h2 id="admin-places-title">Manage public places</h2>
              <p>Update facilities and verification status; scores are recalculated automatically.</p>
            </div>
          </div>
          <div className="admin-place-layout">
            <div className="admin-place-list">
              {places.map((place) => (
                <article className="admin-place-row" key={place.id}>
                  <div>
                    <strong>{place.name}</strong>
                    <span>{categoryLabels[place.category]} · {place.city}</span>
                    <small>{place.accessibility_score}/100 · {place.verification_status}{place.is_sample ? ' · sample' : ''}</small>
                  </div>
                  <button className="text-button" type="button" onClick={() => beginEdit(place)}>Edit</button>
                </article>
              ))}
            </div>

            <form className="phase-form admin-place-form" onSubmit={savePlace}>
              <h3>{editingPlaceId ? 'Edit place' : 'Add a place'}</h3>
              <div className="form-grid-two">
                <label>
                  <span>Name</span>
                  <input value={placeForm.name} onChange={(event) => setPlaceField('name', event.target.value)} minLength={2} maxLength={160} required />
                </label>
                <label>
                  <span>URL slug</span>
                  <input value={placeForm.slug} onChange={(event) => setPlaceField('slug', event.target.value)} pattern="[a-z0-9]+(-[a-z0-9]+)*" minLength={3} maxLength={100} required />
                </label>
                <label>
                  <span>Place type</span>
                  <select value={placeForm.category} onChange={(event) => setPlaceField('category', event.target.value)}>
                    {Object.entries(categoryLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
                  </select>
                </label>
                <label>
                  <span>City</span>
                  <input value={placeForm.city} onChange={(event) => setPlaceField('city', event.target.value)} minLength={2} maxLength={100} required />
                </label>
                <label>
                  <span>State</span>
                  <input value={placeForm.state} onChange={(event) => setPlaceField('state', event.target.value)} minLength={2} maxLength={100} required />
                </label>
                <label>
                  <span>Verification status</span>
                  <select value={placeForm.verification_status} onChange={(event) => setPlaceField('verification_status', event.target.value)}>
                    <option value="unverified">Unverified</option>
                    <option value="verified">Verified</option>
                  </select>
                </label>
              </div>
              <label>
                <span>Address</span>
                <input value={placeForm.address} onChange={(event) => setPlaceField('address', event.target.value)} minLength={3} maxLength={240} required />
              </label>
              <label>
                <span>Description</span>
                <textarea value={placeForm.description} onChange={(event) => setPlaceField('description', event.target.value)} minLength={10} maxLength={500} required rows={3} />
              </label>
              <div className="form-grid-two">
                <label>
                  <span>Latitude (optional)</span>
                  <input type="number" step="any" min="-90" max="90" value={placeForm.latitude} onChange={(event) => setPlaceField('latitude', event.target.value)} />
                </label>
                <label>
                  <span>Longitude (optional)</span>
                  <input type="number" step="any" min="-180" max="180" value={placeForm.longitude} onChange={(event) => setPlaceField('longitude', event.target.value)} />
                </label>
              </div>
              <fieldset className="admin-facility-fieldset">
                <legend>Listed facilities</legend>
                <div className="admin-facility-grid">
                  {Object.entries(facilityLabels).map(([key, label]) => (
                    <label className="admin-facility-option" key={key}>
                      <input
                        type="checkbox"
                        checked={placeForm.facilities[key]}
                        onChange={(event) => setPlaceForm((current) => ({
                          ...current,
                          facilities: { ...current.facilities, [key]: event.target.checked },
                        }))}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="admin-actions">
                <button className="button button-primary" type="submit" disabled={busyAction === 'place'}>
                  <Save size={16} aria-hidden="true" /> {busyAction === 'place' ? 'Saving…' : editingPlaceId ? 'Save place changes' : 'Add place'}
                </button>
                {editingPlaceId && <button className="button button-secondary" type="button" onClick={clearPlaceForm}>Cancel edit</button>}
              </div>
            </form>
          </div>
        </section>
      </main>
    </div>
  )
}

export default AdminDashboardPage
