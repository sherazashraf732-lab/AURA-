import logging
import smtplib
from email.message import EmailMessage
from typing import Protocol

import httpx
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.identity import OutboxEmail

log = logging.getLogger("aura.mail")


class Mailer(Protocol):
    def send(self, db: Session, to: str, subject: str, body: str) -> None: ...


class OutboxMailer:
    """Development/test mailer: stores messages in the outbox table (viewable by admins in dev)."""

    def send(self, db: Session, to: str, subject: str, body: str) -> None:
        db.add(OutboxEmail(to_email=to, subject=subject, body=body))
        log.info(
            "email queued to outbox subject=%r", subject
        )  # never log the body (contains tokens)


class ResendMailer:
    """Resend HTTP API (free plan: 100 emails/day, 3,000/month, verified 2026-11-20)."""

    def __init__(self, api_key: str, sender: str) -> None:
        self.api_key, self.sender = api_key, sender

    def send(self, db: Session, to: str, subject: str, body: str) -> None:
        r = httpx.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {self.api_key}"},
            json={"from": self.sender, "to": [to], "subject": subject, "text": body},
            timeout=10,
        )
        if r.status_code >= 400:
            log.error("resend send failed status=%s", r.status_code)
            raise RuntimeError("email delivery failed")


class SmtpMailer:
    """Plain SMTP with STARTTLS (Gmail: about 500 messages/day on a personal account)."""

    def __init__(self, host: str, port: int, user: str, password: str, sender: str) -> None:
        self.host, self.port, self.user, self.password, self.sender = (
            host,
            port,
            user,
            password,
            sender,
        )

    def send(self, db: Session, to: str, subject: str, body: str) -> None:
        msg = EmailMessage()
        msg["From"], msg["To"], msg["Subject"] = f"AURA <{self.sender}>", to, subject
        msg.set_content(body)
        password = self.password.replace(" ", "")  # Google shows App Passwords with spaces
        try:
            self._deliver(msg, self.port, password)
        except (TimeoutError, ConnectionError) as e:
            if self.port == 465:
                raise RuntimeError("email delivery failed") from e
            # Many networks block port 587; fall back to implicit TLS on 465.
            log.warning("smtp port %s unreachable, retrying on 465", self.port)
            try:
                self._deliver(msg, 465, password)
            except (smtplib.SMTPException, OSError) as e2:
                log.error("smtp send failed: %s", type(e2).__name__)
                raise RuntimeError("email delivery failed") from e2
        except (smtplib.SMTPException, OSError) as e:
            log.error("smtp send failed: %s", type(e).__name__)
            raise RuntimeError("email delivery failed") from e

    def _deliver(self, msg: EmailMessage, port: int, password: str) -> None:
        if port == 465:
            with smtplib.SMTP_SSL(self.host, port, timeout=15) as smtp:
                smtp.login(self.user, password)
                smtp.send_message(msg)
        else:
            with smtplib.SMTP(self.host, port, timeout=15) as smtp:
                smtp.starttls()
                smtp.login(self.user, password)
                smtp.send_message(msg)


def get_mailer() -> Mailer:
    s = get_settings()
    if s.smtp_host and s.smtp_user and s.smtp_password:
        return SmtpMailer(
            s.smtp_host,
            s.smtp_port,
            s.smtp_user,
            s.smtp_password.get_secret_value(),
            s.mail_from or s.smtp_user,
        )
    if s.resend_api_key and s.mail_from:
        return ResendMailer(s.resend_api_key.get_secret_value(), s.mail_from)
    if s.is_production:
        raise RuntimeError("Configure SMTP_* or RESEND_API_KEY + MAIL_FROM in production")
    return OutboxMailer()
