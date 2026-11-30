import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")


def get_secret_key() -> str:
    secret_key = os.getenv("ACCESSABLE_SECRET_KEY", "")
    if len(secret_key) < 32 or secret_key.startswith("REPLACE_"):
        raise RuntimeError(
            "Set ACCESSABLE_SECRET_KEY in backend/.env to a random value "
            "containing at least 32 characters."
        )
    return secret_key


def get_database_url() -> str:
    return os.getenv("ACCESSABLE_DATABASE_URL", "sqlite:///./accessable.db")


def get_gemini_api_key() -> str | None:
    value = os.getenv("GEMINI_API_KEY", "").strip()
    return value or None


def get_gemini_model() -> str:
    return os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()


def get_admin_emails() -> set[str]:
    return {
        email.strip().lower()
        for email in os.getenv("ACCESSABLE_ADMIN_EMAILS", "").split(",")
        if email.strip()
    }


def get_cors_origins() -> list[str]:
    configured = os.getenv("ACCESSABLE_CORS_ORIGINS", "")
    return [origin.strip() for origin in configured.split(",") if origin.strip()]


def get_upload_directory() -> Path:
    configured = Path(os.getenv("ACCESSABLE_UPLOAD_DIR", "uploads"))
    if configured.is_absolute():
        return configured
    return Path(__file__).resolve().parents[1] / configured
