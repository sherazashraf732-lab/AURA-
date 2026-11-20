"""Print the latest verification/reset link sent to an address (only when no email provider is set).

Usage (from backend/):  uv run python scripts_verify_link.py you@example.com
Reads the same database the app uses (Neon via ../.env.local). Owner-only tool; never deploy it.
"""

import sys

from sqlalchemy import select

from app.database.session import _session_factory
from app.models.identity import OutboxEmail

db = _session_factory()()
q = select(OutboxEmail).order_by(OutboxEmail.created_at.desc())
if len(sys.argv) > 1:  # no argument: show the most recent email of all
    q = q.where(OutboxEmail.to_email == sys.argv[1].strip().lower())
mail = db.scalars(select(OutboxEmail).where(OutboxEmail.to_email == sys.argv[1].strip().lower())
                  .order_by(OutboxEmail.created_at.desc())).first()  # fmt: skip
print(f"To: {mail.to_email}
{mail.body}" if mail else "No email found for that address.")
