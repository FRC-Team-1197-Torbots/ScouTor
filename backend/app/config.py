import json
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./scoutor.db"
    secret_key: str = "dev-secret-change-in-production"
    cors_origins: list[str] = ["http://localhost:5173"]
    tba_api_key: str = ""

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, v: object) -> list[str]:
        if isinstance(v, list):
            return v
        if not isinstance(v, str) or not v.strip():
            return ["http://localhost:5173"]
        try:
            parsed = json.loads(v)
            if isinstance(parsed, list):
                return parsed
        except json.JSONDecodeError:
            pass
        # Fall back to comma-separated: "http://a.com,http://b.com"
        return [origin.strip() for origin in v.split(",") if origin.strip()]


settings = Settings()
