from datetime import datetime, timedelta, timezone

import jwt
from pwdlib import PasswordHash

ACCESS_TOKEN_LIFETIME = timedelta(hours=1)
ACCESS_TOKEN_SECONDS = int(ACCESS_TOKEN_LIFETIME.total_seconds())
JWT_ALGORITHM = "HS256"
password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, stored_hash: str) -> bool:
    return password_hash.verify(password, stored_hash)


def create_access_token(user_id: int, secret_key: str) -> str:
    expires_at = datetime.now(timezone.utc) + ACCESS_TOKEN_LIFETIME
    return jwt.encode(
        {"sub": str(user_id), "exp": expires_at},
        secret_key,
        algorithm=JWT_ALGORITHM,
    )
