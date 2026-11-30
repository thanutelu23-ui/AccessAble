from typing import Any

FACILITY_WEIGHTS: tuple[dict[str, Any], ...] = (
    {"key": "accessible_entrance", "label": "Accessible entrance", "weight": 15},
    {"key": "wheelchair_ramp", "label": "Wheelchair ramp", "weight": 15},
    {"key": "elevator", "label": "Elevator", "weight": 15},
    {"key": "accessible_washroom", "label": "Accessible washroom", "weight": 15},
    {"key": "obstacle_free_pathway", "label": "Obstacle-free pathway", "weight": 15},
    {"key": "accessible_parking", "label": "Accessible parking", "weight": 10},
    {"key": "tactile_path", "label": "Tactile path", "weight": 8},
    {"key": "visual_assistance", "label": "Visual assistance", "weight": 7},
)


def calculate_accessibility_score(
    facilities: dict[str, bool],
    verification_status: str,
) -> tuple[int, list[dict[str, Any]]]:
    breakdown = []
    score = 0
    for facility in FACILITY_WEIGHTS:
        available = facilities.get(facility["key"]) is True
        points = facility["weight"] if available else 0
        score += points
        breakdown.append(
            {
                **facility,
                "available": available,
                "points": points,
                "verification_status": verification_status,
            }
        )
    return score, breakdown
