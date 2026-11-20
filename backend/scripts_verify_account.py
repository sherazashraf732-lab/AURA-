"""Owner tool: mark an account as verified directly in the Neon database (no email needed).

Usage (from backend/):  uv run python scripts_verify_account.py you@example.com
Always uses the Neon DATABASE_URL from ../.env.local, ignoring any DATABASE_URL in the shell.
"""

import os
import sys
from pathlib import Path

env = Path(__file__).resolve().parent.parent / ".env.local"
for line in env.read_text(encoding="utf-8").splitlines():
    if line.startswith("DATABASE_URL="):
        os.environ["DATABASE_URL"] = line.split("=", 1)[1].strip().strip("'\"")

from sqlalchemy import select  # noqa: E402

from app.core.config import get_settings  # noqa: E402
from app.database.session import _session_factory, utcnow  # noqa: E402
from app.models.identity import User  # noqa: E402

db = _session_factory()()
host = get_settings().database_url.split("@")[-1].split("/")[0]
users = db.scalars(select(User).order_by(User.created_at.desc())).all()
print(f"Database: {host} · {len(users)} account(s): " + ", ".join(u.email for u in users))
if len(sys.argv) < 2:
    sys.exit("Run again with your email address.")
user = next((u for u in users if u.email == sys.argv[1].strip().lower()), None)
if user is None:
    sys.exit("That email has no account. Sign up first, or copy the address exactly from the list.")
if user.email_verified_at is None:
    user.email_verified_at = utcnow()
    admin = get_settings().bootstrap_admin_email
    if admin and admin.strip().lower() == user.email:
        user.role = "admin"
    db.commit()
print(f"Verified: {user.email} (role: {user.role}). You can sign in now.")
