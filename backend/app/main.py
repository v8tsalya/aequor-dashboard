from fastapi import FastAPI
from sqlalchemy import text
from app.db.database import SessionLocal, engine
from app.db import models
from app.api import jobs

models.Base.metadata.create_all(bind=engine)

app = FastAPI()

app.include_router(jobs.router)

@app.get("/health")
def health_check():
    return {"status": "ok"}

@app.get("/db-health")
def db_health_check():
    try:
        db = SessionLocal()
        db.execute(text("SELECT 1"))
        db.close()
        return {"database": "connected"}
    except Exception as e:
        return {"database": "error", "details": str(e)}