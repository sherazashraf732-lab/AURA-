"""Print the latest verification/reset link sent to an address (only when no email provider is set).

Usage (from backend/):  uv run python scripts_verify_link.py you@example.com
Reads the same database the app uses (Neon via ../.env.local). Owner-only tool; never deploy it.
"""

import sys

from sqlalchemy import select

from app.database.session import _session_factory
from app.models.identity import OutboxEmail

if len(sys.argv) != 2:
    sys.exit("usage: uv run python scripts_verify_link.py <email>")
db = _session_factory()()
mail = db.scalars(select(OutboxEmail).where(OutboxEmail.to_email == sys.argv[1].strip().lower())
                  .order_by(OutboxEmail.created_at.desc())).first()  # fmt: skip
print(mail.body if mail else "No email found for that address.")
