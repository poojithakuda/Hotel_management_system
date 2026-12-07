from pydantic_settings import BaseSettings, SettingsConfigDict
from decimal import Decimal
from pydantic import Field
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker


class Settings(BaseSettings):
    database_url: str = "sqlite:///./hotel.db"
    jwt_secret: str = "development-only-change-me"
    jwt_expire_minutes: int = 480
    cors_origins: str = "http://localhost:5173"
    tax_rate: Decimal = Field(default=Decimal("0.00"), ge=0, le=1)

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


settings = Settings()
connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, connect_args=connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
