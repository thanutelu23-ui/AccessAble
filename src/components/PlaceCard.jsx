import { ArrowRight, Building2, HeartPulse, Landmark, Plane, TrainFront } from 'lucide-react'
import { Link } from 'react-router-dom'

const categoryDetails = {
  hospital: { label: 'Hospital', icon: HeartPulse },
  railway_station: { label: 'Railway station', icon: TrainFront },
  shopping_mall: { label: 'Shopping mall', icon: Building2 },
  airport: { label: 'Airport', icon: Plane },
  government_building: { label: 'Government building', icon: Landmark },
}

function PlaceCard({ place }) {
  const { icon: Icon, label } = categoryDetails[place.category] ?? categoryDetails.government_building

  return (
    <article className="place-card">
      <div className="place-card-header">
        <span className="category-icon"><Icon size={20} aria-hidden="true" /></span>
        <div className="place-title">
          <h3>{place.name}</h3>
          <p>{label} · {place.city}, {place.state}</p>
        </div>
        <div className="place-score" aria-label={`${place.accessibility_score} out of 100 accessibility score`}>
          <strong>{place.accessibility_score}</strong><span>/100</span>
        </div>
      </div>
      <p className="place-description">{place.description}</p>
      <div className="place-badges">
        <span className="sample-badge">{place.is_sample ? 'Sample listing' : 'Public listing'}</span>
        <span className="unverified-badge">{place.verification_status}</span>
      </div>
      <details className="score-details">
        <summary>View facilities and score breakdown</summary>
        <ul className="facility-score-list">
          {place.score_breakdown.map((facility) => (
            <li key={facility.key}>
              <span className="facility-name">{facility.label}</span>
              <span className="facility-points">{facility.points}/{facility.weight}</span>
              <span className={facility.available ? 'facility-listed' : 'facility-not-listed'}>
                {facility.available ? 'Listed' : 'Not listed'} · {facility.verification_status}
              </span>
            </li>
          ))}
        </ul>
        <p className="score-method-note">
          Score = sum of weights for listed facilities. {place.is_sample ? 'These fictional sample values are not real-world claims.' : 'Facilities may be unverified; confirm before visiting.'}
        </p>
      </details>
      <Link className="place-details-link" to={`/places/${place.id}`}>
        Place details <ArrowRight size={15} aria-hidden="true" />
      </Link>
    </article>
  )
}

export default PlaceCard
