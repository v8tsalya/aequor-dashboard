from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str
    JOBDIVA_API_URL: str
    JOBDIVA_CLIENT_ID: str
    JOBDIVA_USERNAME: str
    JOBDIVA_PASSWORD: str

    class Config:
        env_file = ".env"

settings = Settings()