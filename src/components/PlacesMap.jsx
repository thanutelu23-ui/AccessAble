import { useEffect, useMemo } from 'react'
import {
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet'
import { Link } from 'react-router-dom'

function FitMapToPoints({ points }) {
  const map = useMap()

  useEffect(() => {
    if (points.length > 1) {
      map.fitBounds(points, { padding: [28, 28], maxZoom: 14 })
    } else if (points.length === 1) {
      map.setView(points[0], 13)
    }
  }, [map, points])

  return null
}

function PlacesMap({
  places = [],
  origin = null,
  destination = null,
  route = false,
  label = 'Map of accessible places',
}) {
  const mappedPlaces = useMemo(
    () => places.filter(
      (place) => Number.isFinite(place.latitude) && Number.isFinite(place.longitude),
    ),
    [places],
  )
  const destinationPoint = useMemo(
    () => (destination ? [destination.latitude, destination.longitude] : null),
    [destination],
  )
  const originPoint = useMemo(
    () => (origin ? [origin.latitude, origin.longitude] : null),
    [origin],
  )
  const routePoints = useMemo(
    () => (route && originPoint && destinationPoint ? [originPoint, destinationPoint] : []),
    [route, originPoint, destinationPoint],
  )
  const points = useMemo(
    () => [
      ...mappedPlaces.map((place) => [place.latitude, place.longitude]),
      ...routePoints,
    ],
    [mappedPlaces, routePoints],
  )
  const center = points[0] ?? [17.4, 78.5]

  return (
    <div className="places-map" role="region" aria-label={label}>
      <MapContainer
        center={center}
        zoom={11}
        scrollWheelZoom={false}
        aria-label={label}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitMapToPoints points={points} />
        {mappedPlaces.map((place) => (
          <CircleMarker
            key={place.id}
            center={[place.latitude, place.longitude]}
            radius={8}
            pathOptions={{ color: '#05636d', fillColor: '#0b9a91', fillOpacity: 0.9 }}
          >
            <Popup>
              <strong>{place.name}</strong>
              <br />
              {place.city} · {place.accessibility_score}/100
              <br />
              {place.is_sample ? 'Fictional, unverified demo marker' : place.verification_status}
              <br />
              <Link to={`/places/${place.id}`}>View place details</Link>
            </Popup>
          </CircleMarker>
        ))}
        {originPoint && (
          <CircleMarker
            center={originPoint}
            radius={7}
            pathOptions={{ color: '#8a4c10', fillColor: '#e6a23c', fillOpacity: 1 }}
          >
            <Popup>{origin.label ?? 'Starting point'}</Popup>
          </CircleMarker>
        )}
        {destinationPoint && (
          <CircleMarker
            center={destinationPoint}
            radius={9}
            pathOptions={{ color: '#17324d', fillColor: '#087f8c', fillOpacity: 1 }}
          >
            <Popup>{destination.name} · destination</Popup>
          </CircleMarker>
        )}
        {routePoints.length > 1 && (
          <Polyline
            positions={routePoints}
            pathOptions={{ color: '#087f8c', dashArray: '8 8', weight: 5 }}
          />
        )}
      </MapContainer>
    </div>
  )
}

export default PlacesMap
