from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.database import SessionLocal
from app.services import jobdiva_service

router = APIRouter()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@router.get("/sync/jobs")
def sync_jobs(db: Session = Depends(get_db)):
    """Authenticate, fetch jobs from JobDiva, save to DB."""
    token = jobdiva_service.get_auth_token()
    jobs = jobdiva_service.fetch_jobs(token)
    count = jobdiva_service.save_jobs(db, jobs)
    return {"synced": count}

@router.get("/sync/candidates")
def sync_candidates(db: Session = Depends(get_db)):
    """Authenticate, fetch candidates from JobDiva, save to DB."""
    token = jobdiva_service.get_auth_token()
    candidates = jobdiva_service.fetch_candidates(token)
    count = jobdiva_service.save_candidates(db, candidates)
    return {"synced": count}

@router.get("/sync/submissions")
def sync_submissions(db: Session = Depends(get_db)):
    from app.db.models import Job
    token = jobdiva_service.get_auth_token()
    all_jobs = db.query(Job).all()
    total = 0
    for job in all_jobs:
        try:
            submissions = jobdiva_service.fetch_submissions_for_job(token, job.id)
            total += jobdiva_service.save_submissions(db, submissions)
        except Exception:
            continue
    return {"synced": total}