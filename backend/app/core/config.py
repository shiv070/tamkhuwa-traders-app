from functools import lru_cache
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_env: str = "development"
    database_url: str = "sqlite:///./tamkhuwa.db"
    jwt_secret: str = "change-this-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 480
    cors_origins: str = "http://localhost:8081"
    message_provider: str = "wame"
    whatsapp_cloud_token: str = ""
    whatsapp_phone_number_id: str = ""
    whatsapp_template_name: str = ""
    whatsapp_template_language: str = "en_US"
    whatsapp_template_parameter_name: str = "customer_name"
    whatsapp_template_image_url: str = ""
    whatsapp_cloud_api_version: str = "v25.0"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @field_validator("database_url")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        if "pooler.supabase.com" in value and "sslmode=" not in value:
            value += "&sslmode=require" if "?" in value else "?sslmode=require"
        if value.startswith("postgresql+psycopg://"):
            return value.replace("postgresql+psycopg://", "postgresql+psycopg2://", 1)
        if value.startswith("postgresql+psycopg2://"):
            return value
        if value.startswith("postgresql://"):
            return value.replace("postgresql://", "postgresql+psycopg2://", 1)
        if value.startswith("postgres://"):
            return value.replace("postgres://", "postgresql+psycopg2://", 1)
        return value

    @field_validator("whatsapp_template_name", "whatsapp_template_parameter_name")
    @classmethod
    def normalize_template_values(cls, value: str) -> str:
        return value.strip()

    @field_validator("whatsapp_template_language")
    @classmethod
    def normalize_template_language(cls, value: str) -> str:
        normalized = value.strip().lower().replace("-", "_")
        aliases = {"english": "en_US", "english_us": "en_US", "en": "en_US", "en_us": "en_US", "hindi": "hi_IN", "hi": "hi_IN", "hi_in": "hi_IN"}
        return aliases.get(normalized, value.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
