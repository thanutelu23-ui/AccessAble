from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import (
    get_admin_emails,
    get_cors_origins,
    get_database_url,
    get_gemini_api_key,
    get_gemini_model,
    get_secret_key,
    get_upload_directory,
)
from app.migrations import initialize_database
from app.models import User
from app.routers.assistant import router as assistant_router
from app.routers.admin import router as admin_router
from app.routers.auth import router as auth_router
from app.routers.places import router as places_router
from app.routers.preferences import router as preferences_router
from app.routers.reports import router as reports_router
from app.seed import seed_sample_places


def create_app(
    database_url: str | None = None,
    secret_key: str | None = None,
    admin_emails: set[str] | None = None,
    upload_directory: str | Path | None = None,
    cors_origins: list[str] | None = None,
) -> FastAPI:
    configured_secret_key = secret_key or get_secret_key()
    configured_database_url = database_url or get_database_url()
    configured_admin_emails = {
        email.strip().lower()
        for email in (admin_emails if admin_emails is not None else get_admin_emails())
        if email.strip()
    }
    connect_args = {"check_same_thread": False} if configured_database_url.startswith("sqlite") else {}
    engine_options = {}
    if configured_database_url in {"sqlite://", "sqlite:///:memory:"}:
        engine_options["poolclass"] = StaticPool

    engine = create_engine(
        configured_database_url,
        connect_args=connect_args,
        **engine_options,
    )
    session_factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        initialize_database(engine)
        with session_factory() as session:
            seed_sample_places(session)
            if configured_admin_emails:
                configured_admins = session.scalars(
                    select(User).where(User.email.in_(configured_admin_emails))
                ).all()
                for user in configured_admins:
                    user.role = "admin"
                session.commit()
        yield
        engine.dispose()

    application = FastAPI(
        title="AccessAble API",
        description="Authentication and profile endpoints for the AccessAble platform.",
        version="0.4.0",
        lifespan=lifespan,
    )
    application.state.secret_key = configured_secret_key
    application.state.session_factory = session_factory
    application.state.gemini_api_key = get_gemini_api_key()
    application.state.gemini_model = get_gemini_model()
    application.state.admin_emails = configured_admin_emails
    application.state.upload_directory = Path(upload_directory) if upload_directory else get_upload_directory()
    configured_cors_origins = cors_origins if cors_origins is not None else get_cors_origins()
    application.state.cors_origins = configured_cors_origins or [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ]
    application.add_middleware(
        CORSMiddleware,
        allow_origins=application.state.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH"],
        allow_headers=["Authorization", "Content-Type"],
    )
    application.include_router(auth_router)
    application.include_router(preferences_router)
    application.include_router(places_router)
    application.include_router(assistant_router)
    application.include_router(reports_router)
    application.include_router(admin_router)

    @application.get("/api/v1/health", tags=["health"])
    def health_check() -> dict[str, str]:
        return {"status": "ok"}

    return application


app = create_app()
