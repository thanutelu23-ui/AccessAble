export const categoryLabels = {
  hospital: 'Hospital',
  railway_station: 'Railway station',
  shopping_mall: 'Shopping mall',
  airport: 'Airport',
  government_building: 'Government building',
}

export const facilityLabels = {
  accessible_entrance: 'Accessible entrance',
  wheelchair_ramp: 'Wheelchair ramp',
  elevator: 'Elevator',
  accessible_washroom: 'Accessible washroom',
  obstacle_free_pathway: 'Obstacle-free pathway',
  accessible_parking: 'Accessible parking',
  tactile_path: 'Tactile path',
  visual_assistance: 'Visual assistance',
}

export function distanceInKilometers(from, to) {
  const radians = (degrees) => (degrees * Math.PI) / 180
  const latitudeDelta = radians(to.latitude - from.latitude)
  const longitudeDelta = radians(to.longitude - from.longitude)
  const arc = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(from.latitude))
    * Math.cos(radians(to.latitude))
    * Math.sin(longitudeDelta / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc))
}
