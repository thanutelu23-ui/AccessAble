import os
from collections.abc import Iterator

import pytest
from starlette.testclient import TestClient

os.environ.setdefault("ACCESSABLE_SECRET_KEY", "test-secret-key-with-at-least-32-characters")

from app.main import create_app


@pytest.fixture
def client(tmp_path) -> Iterator[TestClient]:
    application = create_app(
        database_url="sqlite://",
        secret_key="test-secret-key-with-at-least-32-characters",
        upload_directory=tmp_path,
    )
    with TestClient(application) as test_client:
        yield test_client
