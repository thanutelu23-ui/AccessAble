from typing import Annotated

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Place, User
from app.routers.auth import get_current_user
from app.routers.places import serialize_place
from app.schemas import (
    AssistantIntent,
    AssistantQueryRequest,
    AssistantResponse,
    LanguageCode,
    PlaceCategory,
    PlaceResponse,
)
from app.scoring import calculate_accessibility_score
from app.services.assistant import (
    detect_city,
    facility_label,
    infer_intent,
    localized_message,
    request_mentions_nearby,
)
from app.services.gemini import interpret_with_gemini

router = APIRouter(prefix="/api/v1/assistant", tags=["voice assistant"])


def _last_place_ids(context: list) -> list[int]:
    for turn in reversed(context):
        if turn.role == "assistant" and turn.place_ids:
            return turn.place_ids
    return []


def _rank_places(
    places: list[Place],
    required_facilities: list[str],
    verification_lookup: dict[int, tuple[int, list[dict]]],
) -> list[Place]:
    def rank(place: Place) -> tuple[int, int, str]:
        preference_matches = sum(
            place.facilities.get(facility) is True
            for facility in required_facilities
        )
        score = verification_lookup[place.id][0]
        return (-preference_matches, -score, place.name.casefold())

    return sorted(places, key=rank)


def _localized_facility_answer(
    place: Place,
    facility_key: str,
    language: LanguageCode,
) -> str:
    is_listed = place.facilities.get(facility_key) is True
    state = localized_message(
        language,
        "listed" if is_listed else "not_listed",
    )
    return localized_message(
        language,
        "facility",
        name=place.name,
        facility=facility_label(facility_key, language),
        state=state,
    )


async def _interpret_request(
    payload: AssistantQueryRequest,
    language: LanguageCode,
    request: Request,
) -> tuple[AssistantIntent, str]:
    api_key = request.app.state.gemini_api_key
    if not api_key:
        return infer_intent(payload.query, payload.conversation_context), "not_configured"

    intent = await interpret_with_gemini(
        query=payload.query,
        language=language,
        context=payload.conversation_context,
        api_key=api_key,
        model=request.app.state.gemini_model,
    )
    if intent is None:
        return infer_intent(payload.query, payload.conversation_context), "unavailable"
    return intent, "gemini"


@router.post("/query", response_model=AssistantResponse)
async def query_assistant(
    payload: AssistantQueryRequest,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> AssistantResponse:
    language = LanguageCode(payload.language or current_user.preferred_language)
    intent, provider_state = await _interpret_request(payload, language, request)
    all_places = list(db.scalars(select(Place)).all())
    place_by_id = {place.id: place for place in all_places}
    previous_place_ids = _last_place_ids(payload.conversation_context)
    has_followup_context = any(place_id in place_by_id for place_id in previous_place_ids)
    city = detect_city(payload.query)

    if intent.intent == "clarification" or (
        intent.intent == "search" and intent.category is None
    ):
        assistant_text = localized_message(language, "clarify")
        return _assistant_response(
            provider_state,
            assistant_text,
            language,
            notice=_fallback_notice(provider_state, language),
            needs_clarification=True,
        )

    if intent.intent == "facility_question" and (
        intent.facility_key is None
        or (intent.category is None and not has_followup_context)
    ):
        assistant_text = localized_message(
            language,
            "clarify_followup" if has_followup_context else "clarify",
        )
        return _assistant_response(
            provider_state,
            assistant_text,
            language,
            notice=_fallback_notice(provider_state, language),
            needs_clarification=True,
        )

    if intent.intent in {"facility_question", "highest_score"} and has_followup_context:
        candidates = [
            place_by_id[place_id]
            for place_id in previous_place_ids
            if place_id in place_by_id
        ]
    else:
        candidates = all_places

    if intent.category is not None:
        candidates = [
            place for place in candidates if place.category == intent.category.value
        ]
    if city:
        candidates = [place for place in candidates if place.city == city]

    if not candidates:
        assistant_text = localized_message(language, "no_results")
        if request_mentions_nearby(payload.query):
            assistant_text = f"{assistant_text} {localized_message(language, 'location')}"
        return _assistant_response(
            provider_state,
            assistant_text,
            language,
            notice=_fallback_notice(provider_state, language),
        )

    verification_lookup = {
        place.id: calculate_accessibility_score(
            place.facilities,
            place.verification_status,
        )
        for place in candidates
    }

    if intent.intent == "facility_question":
        facility_key = intent.facility_key.value
        selected = candidates[:3]
        assistant_text = " ".join(
            [
                _localized_facility_answer(place, facility_key, language)
                for place in selected
            ]
            + [localized_message(language, "verify")]
        )
        return _assistant_response(
            provider_state,
            assistant_text,
            language,
            places=selected,
            notice=_fallback_notice(provider_state, language),
        )

    if intent.intent == "highest_score":
        ranked = sorted(
            candidates,
            key=lambda place: (
                -verification_lookup[place.id][0],
                place.name.casefold(),
            ),
        )
        selected = ranked[:3]
        best_score = verification_lookup[selected[0].id][0]
        assistant_text = localized_message(
            language,
            "highest",
            name=selected[0].name,
            score=best_score,
        )
        return _assistant_response(
            provider_state,
            assistant_text,
            language,
            places=selected,
            notice=_fallback_notice(provider_state, language),
        )

    required_facilities = list(
        dict.fromkeys(
            [facility.value for facility in intent.required_facilities]
            + current_user.accessibility_needs
        )
    )
    ranked = _rank_places(candidates, required_facilities, verification_lookup)
    selected = ranked[:3]
    category_name = intent.category.value.replace("_", " ")
    assistant_text = localized_message(
        language,
        "found",
        count=len(selected),
        category=category_name,
    )
    if required_facilities:
        assistant_text = f"{assistant_text} {localized_message(language, 'ranked')}"
    if request_mentions_nearby(payload.query):
        assistant_text = f"{assistant_text} {localized_message(language, 'location')}"

    return _assistant_response(
        provider_state,
        assistant_text,
        language,
        places=selected,
        notice=_fallback_notice(provider_state, language),
    )


def _fallback_notice(provider_state: str, language: LanguageCode) -> str | None:
    messages = []
    if provider_state == "not_configured":
        messages.append(localized_message(language, "fallback_not_configured"))
    elif provider_state == "unavailable":
        messages.append(localized_message(language, "fallback_unavailable"))
    messages.append(localized_message(language, "sample_warning"))
    return " ".join(messages)


def _assistant_response(
    provider_state: str,
    assistant_text: str,
    language: LanguageCode,
    places: list[Place] | None = None,
    notice: str | None = None,
    needs_clarification: bool = False,
) -> AssistantResponse:
    mode = "gemini" if provider_state == "gemini" else "sample_fallback"
    return AssistantResponse(
        mode=mode,
        assistant_text=assistant_text,
        notice=notice,
        needs_clarification=needs_clarification,
        language=language,
        recommended_places=[
            serialize_place(place) for place in (places or [])[:3]
        ],
    )
