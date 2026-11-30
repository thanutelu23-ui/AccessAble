from collections.abc import Iterable

from app.models import Place
from app.schemas import (
    AssistantIntent,
    ConversationTurn,
    FacilityKey,
    LanguageCode,
    PlaceCategory,
)
from app.scoring import FACILITY_WEIGHTS

CATEGORY_TERMS: dict[PlaceCategory, tuple[str, ...]] = {
    PlaceCategory.HOSPITAL: (
        "hospital", "clinic", "medical centre", "medical center",
        "హాస్పిటల్", "ఆసుపత్రి", "క్లినిక్", "अस्पताल", "हॉस्पिटल", "क्लिनिक",
    ),
    PlaceCategory.RAILWAY_STATION: (
        "railway station", "railway", "train station", "station",
        "రైల్వే స్టేషన్", "రైల్వే", "रेलवे स्टेशन", "रेलवे",
    ),
    PlaceCategory.SHOPPING_MALL: (
        "shopping mall", "mall", "shopping centre", "shopping center",
        "షాపింగ్ మాల్", "మాల్", "शॉपिंग मॉल", "मॉल",
    ),
    PlaceCategory.AIRPORT: (
        "airport", "విమానాశ్రయం", "విమానాశ్రయ", "हवाई अड्डा", "एयरपोर्ट",
    ),
    PlaceCategory.GOVERNMENT_BUILDING: (
        "government office", "government building", "public office",
        "ప్రభుత్వ కార్యాలయం", "ప్రభుత్వ భవనం", "सरकारी कार्यालय", "सरकारी भवन",
    ),
}

FACILITY_TERMS: dict[FacilityKey, tuple[str, ...]] = {
    FacilityKey.ACCESSIBLE_ENTRANCE: (
        "accessible entrance", "step-free entrance", "సులభ ప్రవేశం",
        "అందుబాటు ప్రవేశం", "सुगम प्रवेश", "सुलभ प्रवेश",
    ),
    FacilityKey.WHEELCHAIR_RAMP: (
        "wheelchair ramp", "ramp", "wheelchair access", "wheelchair",
        "వీల్ చైర్", "వీల్‌చైర్", "ర్యాంప్", "రాంప్",
        "व्हीलचेयर", "रैम्प", "रैंप",
    ),
    FacilityKey.ELEVATOR: (
        "elevator", "lift", "లిఫ్ట్", "ఎలివేటర్", "लिफ्ट", "एलिवेटर",
    ),
    FacilityKey.ACCESSIBLE_WASHROOM: (
        "accessible washroom", "accessible restroom", "accessible toilet",
        "accessible bathroom", "washroom", "restroom",
        "అందుబాటు మరుగుదొడ్డి", "సులభ మరుగుదొడ్డి",
        "सुलभ शौचालय", "सुगम शौचालय",
    ),
    FacilityKey.OBSTACLE_FREE_PATHWAY: (
        "obstacle-free pathway", "obstacle free path", "clear pathway",
        "అడ్డంకులు లేని మార్గం", "బాధలు లేని మార్గం",
        "बाधा-मुक्त रास्ता", "बिना बाधा का रास्ता",
    ),
    FacilityKey.ACCESSIBLE_PARKING: (
        "accessible parking", "wheelchair parking",
        "అందుబాటు పార్కింగ్", "सुलभ पार्किंग",
    ),
    FacilityKey.TACTILE_PATH: (
        "tactile path", "tactile paving", "braille path",
        "టాక్టైల్ మార్గం", "స్పర్శ మార్గం", "स्पर्श पथ", "टैक्टाइल पथ",
    ),
    FacilityKey.VISUAL_ASSISTANCE: (
        "visual assistance", "visual aid", "braille", "large print",
        "దృష్టి సహాయం", "దృష్టి మార్గదర్శనం", "दृष्टि सहायता", "ब्रेल",
    ),
}

CITY_TERMS = {
    "Hyderabad": ("hyderabad", "హైదరాబాద్", "हैदराबाद"),
    "Visakhapatnam": ("visakhapatnam", "vizag", "విశాఖపట్నం", "विशाखापत्तनम"),
    "Vijayawada": ("vijayawada", "విజయవాడ", "विजयवाड़ा"),
    "Kakinada": ("kakinada", "కాకినాడ", "काकीनाडा"),
}

FACILITY_LABELS = {
    LanguageCode.HINDI: {
        "accessible_entrance": "सुगम प्रवेश",
        "wheelchair_ramp": "व्हीलचेयर रैंप",
        "elevator": "लिफ्ट",
        "accessible_washroom": "सुलभ शौचालय",
        "obstacle_free_pathway": "बाधा-मुक्त रास्ता",
        "accessible_parking": "सुलभ पार्किंग",
        "tactile_path": "स्पर्श पथ",
        "visual_assistance": "दृष्टि सहायता",
    },
    LanguageCode.TELUGU: {
        "accessible_entrance": "అందుబాటు ప్రవేశం",
        "wheelchair_ramp": "వీల్‌చైర్ ర్యాంప్",
        "elevator": "లిఫ్ట్",
        "accessible_washroom": "అందుబాటు మరుగుదొడ్డి",
        "obstacle_free_pathway": "అడ్డంకులు లేని మార్గం",
        "accessible_parking": "అందుబాటు పార్కింగ్",
        "tactile_path": "స్పర్శ మార్గం",
        "visual_assistance": "దృష్టి సహాయం",
    },
}

MESSAGES = {
    LanguageCode.ENGLISH_INDIA: {
        "clarify": "What kind of place are you looking for—for example, a hospital or railway station?",
        "clarify_followup": "Which place or facility are you asking about? Please name a place type or ask a new search.",
        "no_results": "I couldn't find a matching sample place. Try another place type or city.",
        "found": "I found {count} unverified sample listing(s) for {category}.",
        "ranked": "Results are ranked by your selected facilities, then the transparent sample score.",
        "highest": "{name} has the highest sample accessibility score in this group: {score} out of 100.",
        "facility": "In the unverified sample record, {name}: {facility} is {state}.",
        "listed": "listed as available",
        "not_listed": "not listed as available",
        "verify": "Please verify facility details directly before travel.",
        "location": "Your device location was not shared, so these results are not confirmed to be nearby.",
        "fallback_not_configured": "Gemini is not configured; the built-in sample assistant is responding.",
        "fallback_unavailable": "Gemini is unavailable right now; the built-in sample assistant is responding.",
        "sample_warning": "Sample listings and facilities are fictional and unverified.",
        "what_place": "Which type of place should I check?",
    },
    LanguageCode.HINDI: {
        "clarify": "आप किस प्रकार की जगह खोज रहे हैं—जैसे अस्पताल या रेलवे स्टेशन?",
        "clarify_followup": "आप किस जगह या सुविधा के बारे में पूछ रहे हैं? कृपया जगह का प्रकार बताएं या नई खोज पूछें।",
        "no_results": "मुझे मेल खाती नमूना जगह नहीं मिली। कोई दूसरा प्रकार या शहर आज़माएँ।",
        "found": "{category} के लिए {count} अप्रमाणित नमूना सूची मिली।",
        "ranked": "नतीजे आपकी चुनी सुविधाओं और फिर पारदर्शी नमूना स्कोर के अनुसार क्रम में हैं।",
        "highest": "इस समूह में {name} का नमूना पहुँच स्कोर सबसे अधिक है: 100 में से {score}।",
        "facility": "अप्रमाणित नमूना रिकॉर्ड के अनुसार, {name}: {facility} {state}।",
        "listed": "उपलब्ध के रूप में दर्ज है",
        "not_listed": "उपलब्ध के रूप में दर्ज नहीं है",
        "verify": "यात्रा से पहले सुविधा की जानकारी सीधे सत्यापित करें।",
        "location": "आपकी डिवाइस लोकेशन साझा नहीं की गई, इसलिए ये जगहें पास में होने की पुष्टि नहीं है।",
        "fallback_not_configured": "Gemini कॉन्फ़िगर नहीं है; नमूना सहायक जवाब दे रहा है।",
        "fallback_unavailable": "Gemini अभी उपलब्ध नहीं है; नमूना सहायक जवाब दे रहा है।",
        "sample_warning": "नमूना जगहें और सुविधाएँ काल्पनिक और अप्रमाणित हैं।",
        "what_place": "आप किस प्रकार की जगह की जानकारी चाहते हैं?",
    },
    LanguageCode.TELUGU: {
        "clarify": "మీరు ఏ రకమైన ప్రదేశం కోసం చూస్తున్నారు—ఉదాహరణకు ఆసుపత్రి లేదా రైల్వే స్టేషన్?",
        "clarify_followup": "మీరు ఏ ప్రదేశం లేదా సౌకర్యం గురించి అడుగుతున్నారు? ప్రదేశ రకాన్ని చెప్పండి లేదా కొత్త శోధన అడగండి.",
        "no_results": "సరిపోలే నమూనా ప్రదేశం కనిపించలేదు. వేరే ప్రదేశ రకం లేదా నగరాన్ని ప్రయత్నించండి.",
        "found": "{category} కోసం {count} ధృవీకరించని నమూనా జాబితా(లు) కనిపించాయి.",
        "ranked": "మీరు ఎంచుకున్న సౌకర్యాలు, ఆపై పారదర్శక నమూనా స్కోర్ ఆధారంగా ఫలితాలు క్రమబద్ధీకరించబడ్డాయి.",
        "highest": "ఈ సమూహంలో {name} నమూనా ప్రాప్యత స్కోర్ అత్యధికం: 100లో {score}.",
        "facility": "ధృవీకరించని నమూనా రికార్డు ప్రకారం, {name}: {facility} {state}.",
        "listed": "అందుబాటులో ఉన్నట్లు నమోదు చేయబడింది",
        "not_listed": "అందుబాటులో ఉన్నట్లు నమోదు కాలేదు",
        "verify": "ప్రయాణానికి ముందు సౌకర్య వివరాలను నేరుగా ధృవీకరించండి.",
        "location": "మీ పరికర స్థానం భాగస్వామ్యం చేయలేదు; ఈ ప్రదేశాలు దగ్గరలో ఉన్నాయని నిర్ధారించలేము.",
        "fallback_not_configured": "Gemini కాన్ఫిగర్ కాలేదు; నమూనా సహాయకుడు సమాధానం ఇస్తోంది.",
        "fallback_unavailable": "Gemini ప్రస్తుతం అందుబాటులో లేదు; నమూనా సహాయకుడు సమాధానం ఇస్తోంది.",
        "sample_warning": "నమూనా ప్రదేశాలు మరియు సౌకర్యాలు కల్పితమైనవి, ధృవీకరించబడనివి.",
        "what_place": "నేను ఏ రకమైన ప్రదేశాన్ని పరిశీలించాలి?",
    },
}


def _contains_any(query: str, terms: Iterable[str]) -> bool:
    return any(term in query for term in terms)


def detect_category(query: str) -> PlaceCategory | None:
    normalized = query.casefold()
    return next(
        (
            category
            for category, terms in CATEGORY_TERMS.items()
            if _contains_any(normalized, terms)
        ),
        None,
    )


def detect_facilities(query: str) -> list[FacilityKey]:
    normalized = query.casefold()
    return [
        facility
        for facility, terms in FACILITY_TERMS.items()
        if _contains_any(normalized, terms)
    ]


def _last_place_ids(context: list[ConversationTurn]) -> list[int]:
    for turn in reversed(context):
        if turn.role == "assistant" and turn.place_ids:
            return turn.place_ids
    return []


def infer_intent(query: str, context: list[ConversationTurn]) -> AssistantIntent:
    normalized = query.casefold()
    category = detect_category(normalized)
    facilities = detect_facilities(normalized)
    question_markers = (
        "?", "does ", "is there", "which ", "what ", "has ",
        "ఉందా", "ఏది", "ఏ ఆసుపత్రి", "ఏ స్టేషన్",
        "क्या", "कौन", "है क्या",
    )
    highest_markers = (
        "highest score", "highest accessibility", "best score",
        "అత్యధిక స్కోర్", "అత్యుత్తమ స్కోర్", "सबसे अधिक स्कोर", "सबसे अच्छा स्कोर",
    )

    if _contains_any(normalized, highest_markers):
        intent = "highest_score"
    elif facilities and _contains_any(normalized, question_markers):
        intent = "facility_question"
    elif facilities and _last_place_ids(context):
        intent = "facility_question"
    elif category:
        intent = "search"
    else:
        intent = "clarification"

    return AssistantIntent(
        intent=intent,
        category=category,
        required_facilities=facilities,
        facility_key=facilities[0] if intent == "facility_question" and facilities else None,
    )


def localized_message(language: LanguageCode, key: str, **values: object) -> str:
    template = MESSAGES[language][key]
    return template.format(**values)


def facility_label(facility_key: str, language: LanguageCode) -> str:
    translated_labels = FACILITY_LABELS.get(language, {})
    if facility_key in translated_labels:
        return translated_labels[facility_key]
    return next(
        item["label"]
        for item in FACILITY_WEIGHTS
        if item["key"] == facility_key
    )


def detect_city(query: str) -> str | None:
    normalized = query.casefold()
    return next(
        (
            city
            for city, terms in CITY_TERMS.items()
            if _contains_any(normalized, terms)
        ),
        None,
    )


def request_mentions_nearby(query: str) -> bool:
    return _contains_any(
        query.casefold(),
        ("near me", "nearby", "closest", "నా దగ్గర", "దగ్గరలో", "मेरे पास", "नज़दीक"),
    )
