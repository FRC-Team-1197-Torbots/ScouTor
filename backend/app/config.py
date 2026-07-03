import json
from pydantic_settings import BaseSettings, SettingsConfigDict


def _parse_cors(v: str) -> list[str]:
    if not v.strip():
        return ["http://localhost:5173"]
    try:
        parsed = json.loads(v)
        if isinstance(parsed, list):
            return [str(o) for o in parsed]
    except json.JSONDecodeError:
        pass
    return [o.strip() for o in v.split(",") if o.strip()]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./data/scoutor.db"
    secret_key: str = "dev-secret-change-in-production"
    cors_origins: str = "http://localhost:5173"
    tba_api_key: str = ""
    pit_photos_dir: str = "./data/pit_photos"

    @property
    def cors_origins_list(self) -> list[str]:
        return _parse_cors(self.cors_origins)


settings = Settings()
