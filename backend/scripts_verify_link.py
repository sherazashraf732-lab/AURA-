"""Print the latest verification/reset email (only needed when no email provider is set).

Usage (from backend/):  uv run python scripts_verify_link.py [you@example.com]
Without an address it shows the most recent email of all. Reads the same database as the app
(Neon via ../.env.local). Owner-only tool; never deploy it.
"""

import sys

from sqlalchemy import select

from app.database.session import _session_factory
from app.models.identity import OutboxEmail

q = select(OutboxEmail).order_by(OutboxEmail.created_at.desc())
if len(sys.argv) > 1:
    q = q.where(OutboxEmail.to_email == sys.argv[1].strip().lower())
mail = _session_factory()().scalars(q).first()
print(f"To: {mail.to_email}\n{mail.body}" if mail else "No email found for that address.")
