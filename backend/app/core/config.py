from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """All configuration comes from environment variables or backend/.env (never committed)."""

    # backend/.env, then the repo-root .env.local that `neon deploy` writes (later file wins).
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env.local"),
        env_file_encoding="utf-8",
        extra="ignore",
        str_strip_whitespace=True,  # values pasted into hosting dashboards often end in a newline
    )

    app_env: Literal["development", "test", "staging", "production"] = "development"
    app_name: str = "AURA"
    app_url: str = "http://localhost:5173"
    api_base_url: str = "http://localhost:8000"
    secret_key: SecretStr = SecretStr("dev-only-insecure-secret-change-me")
    database_url: str = "postgresql+psycopg://aura:aura@127.0.0.1:5433/aura"

    # Model used when a request names none: Auto (free failover). Tests set the offline demo model.
    default_provider: str = "auto"
    default_model: str = "auto"
    ollama_url: str = ""  # e.g. http://127.0.0.1:11434 when running AURA on your own computer
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:5173"])

    # Safety defaults (spec: no paid usage unless explicitly enabled by the owner).
    allow_paid_provider_usage: bool = False
    global_daily_spend_limit: float = 0
    default_user_daily_request_limit: int = 100_000
    max_upload_mb: int = 20
    max_concurrent_jobs_per_user: int = 2

    groq_api_key: SecretStr | None = None
    gemini_api_key: SecretStr | None = None
    openrouter_api_key: SecretStr | None = None
    mistral_api_key: SecretStr | None = None
    cloudflare_api_token: SecretStr | None = None
    cloudflare_account_id: str | None = None
    cerebras_api_key: SecretStr | None = None
    huggingface_api_key: SecretStr | None = None
    nvidia_api_key: SecretStr | None = None
    zhipu_api_key: SecretStr | None = None
    siliconflow_api_key: SecretStr | None = None
    sambanova_api_key: SecretStr | None = None
    tavily_api_key: SecretStr | None = None
    serper_api_key: SecretStr | None = None
    pixabay_api_key: SecretStr | None = None
    exa_api_key: SecretStr | None = None
    # Shared free-tier protection: total AURA requests per provider per UTC day.
    provider_daily_request_cap: int = 100_000

    sentry_dsn: SecretStr | None = None  # optional error monitoring (Sentry free plan)

    resend_api_key: SecretStr | None = None
    mail_from: str | None = None
    # SMTP (e.g. Gmail: smtp.gmail.com, port 587, your address, a Google App Password)
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: SecretStr | None = None
    bootstrap_admin_email: str | None = None  # first user with this email becomes admin

    session_ttl_hours: int = 24 * 7
    email_verification_ttl_hours: int = 24
    password_reset_ttl_minutes: int = 30

    @field_validator("database_url")
    @classmethod
    def _psycopg_driver(cls, v: str) -> str:
        """Neon and most hosts give postgres:// URLs; SQLAlchemy needs the psycopg driver."""
        for prefix in ("postgres://", "postgresql://"):
            if v.startswith(prefix):
                return "postgresql+psycopg://" + v[len(prefix) :]
        return v

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"


@lru_cache
def get_settings() -> Settings:
    s = Settings()
    if s.is_production and s.secret_key.get_secret_value().startswith("dev-only"):
        raise RuntimeError("SECRET_KEY must be set in production")
    return s
