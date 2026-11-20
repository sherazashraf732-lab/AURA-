import os
from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

import app.api.v1.router  # noqa: F401  (registers tables defined next to their routes)
import app.models  # noqa: F401  (registers all tables on Base.metadata)
from app.core.config import Settings, get_settings
from app.database.session import Base

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# The URL always comes from settings/env, never from alembic.ini (keeps credentials out of Git).
# Neon: migrate over the direct (unpooled) URL when given, serve the app over the pooled one.
_direct = os.environ.get("MIGRATION_DATABASE_URL")
_url = Settings(database_url=_direct).database_url if _direct else get_settings().database_url
config.set_main_option("sqlalchemy.url", _url.replace("%", "%%"))
target_metadata = Base.metadata


def run_migrations_offline() -> None:
    context.configure(
        url=config.get_main_option("sqlalchemy.url"),
        target_metadata=target_metadata,
        literal_binds=True,
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata, compare_type=True)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
