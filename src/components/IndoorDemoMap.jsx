function IndoorDemoMap() {
  return (
    <div className="indoor-map-wrap">
      <svg
        className="indoor-map"
        viewBox="0 0 640 330"
        role="img"
        aria-labelledby="indoor-map-title indoor-map-description"
      >
        <title id="indoor-map-title">Simulated sample hospital floor plan</title>
        <desc id="indoor-map-description">
          A fictional floor plan with an entrance, reception, elevator, and consultation room.
          A dashed line shows a simulated route from the entrance to the elevator.
        </desc>
        <rect x="18" y="18" width="604" height="294" rx="14" className="floor-outline" />
        <rect x="34" y="34" width="145" height="103" rx="8" className="floor-room" />
        <text x="106" y="81" textAnchor="middle" className="floor-label">Reception</text>
        <rect x="461" y="34" width="145" height="103" rx="8" className="floor-room" />
        <text x="533" y="81" textAnchor="middle" className="floor-label">Consultation</text>
        <rect x="461" y="193" width="145" height="103" rx="8" className="floor-room" />
        <text x="533" y="240" textAnchor="middle" className="floor-label">Accessible WC</text>
        <rect x="34" y="193" width="145" height="103" rx="8" className="floor-room" />
        <text x="106" y="240" textAnchor="middle" className="floor-label">Entrance</text>
        <rect x="270" y="213" width="100" height="72" rx="8" className="floor-elevator" />
        <text x="320" y="253" textAnchor="middle" className="floor-label">Elevator</text>
        <path d="M 180 245 L 220 245 L 220 165 L 420 165 L 420 245 L 270 245" className="floor-route" />
        <circle cx="180" cy="245" r="10" className="floor-start" />
        <circle cx="270" cy="245" r="10" className="floor-end" />
        <text x="201" y="278" className="floor-caption">Simulated step-free route</text>
      </svg>
    </div>
  )
}

export default IndoorDemoMap
