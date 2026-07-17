import requests
from app.core.config import settings


def get_auth_token():
    """Authenticate with JobDiva and return a token."""
    auth_url = f"{settings.JOBDIVA_API_URL}/api/authenticate"
    params = {
        "clientid": settings.JOBDIVA_CLIENT_ID,
        "username": settings.JOBDIVA_USERNAME,
        "password": settings.JOBDIVA_PASSWORD,
    }
    response = requests.get(auth_url, params=params)
    response.raise_for_status()
    return response.text.strip()


def fetch_jobs(token):
    """Fetch jobs from JobDiva via SearchJob."""
    url = f"{settings.JOBDIVA_API_URL}/api/jobdiva/SearchJob"
    headers = {"Authorization": token}
    params = {}
    response = requests.get(url, headers=headers, params=params)
    response.raise_for_status()
    return response.json()


def save_jobs(db, jobs_data):
    """Save jobs into the database (upsert)."""
    from app.db.models import Job

    count = 0
    for job in jobs_data:
        existing = db.query(Job).filter(Job.id == job.get("id")).first()
        if existing:
            obj = existing
        else:
            obj = Job(id=job.get("id"))

        obj.division_id = job.get("divisionId")
        obj.company_id = job.get("company id")
        obj.company = job.get("company")
        obj.reference = job.get("reference #")
        obj.job_title = job.get("job title")
        obj.city = job.get("city")
        obj.state = job.get("state")
        obj.country = job.get("country")
        obj.department = job.get("department")
        obj.job_status = job.get("job status")
        obj.job_type = job.get("job type")
        obj.issue_date = job.get("issue date")
        obj.start_date = job.get("start date")
        obj.end_date = job.get("end date")
        obj.min_rate = job.get("minimum rate")
        obj.max_rate = job.get("maximum rate")
        obj.positions = job.get("positions")
        obj.job_description = job.get("job description")

        db.add(obj)
        count += 1

    db.commit()
    return count


def fetch_candidates(token):
    url = f"{settings.JOBDIVA_API_URL}/api/jobdiva/searchCandidateProfile"
    headers = {"Authorization": token}
    params = {
        "maxreturned": 200,
        "createdDate": "01/01/2020 00:00:00",
    }
    response = requests.post(url, headers=headers, params=params)
    response.raise_for_status()
    return response.json()


def save_candidates(db, candidates_data):
    """Save candidates into the database (upsert)."""
    from app.db.models import Candidate

    count = 0
    for c in candidates_data:
        existing = db.query(Candidate).filter(Candidate.id == c.get("id")).first()
        obj = existing if existing else Candidate(id=c.get("id"))

        obj.first_name = c.get("first name")
        obj.last_name = c.get("last name")
        obj.email = c.get("email")
        obj.alternate_email = c.get("alternate email")
        obj.phone_1 = c.get("phone 1")
        obj.city = c.get("city")
        obj.state = c.get("state")
        obj.country = c.get("country")
        obj.available = str(c.get("available"))

        db.add(obj)
        count += 1

    db.commit()
    return count

def fetch_submissions_for_job(token, job_id):
    """Fetch submittals for a specific job."""
    url = f"{settings.JOBDIVA_API_URL}/api/jobdiva/searchSubmittal"
    headers = {"Authorization": token}
    params = {"jobid": job_id}
    response = requests.get(url, headers=headers, params=params)
    response.raise_for_status()
    return response.json()


def save_submissions(db, submissions_data):
    """Save submissions into the database (upsert)."""
    from app.db.models import Submission

    count = 0
    for s in submissions_data:
        sub_id = s.get("submittal id")
        existing = db.query(Submission).filter(Submission.id == sub_id).first()
        obj = existing if existing else Submission(id=sub_id)

        obj.job_id = s.get("job id in jd")
        obj.candidate_id = s.get("candidate id in jd")
        obj.submittal_status = s.get("submittal status")
        obj.submittal_date = s.get("submittal date")
        obj.interview_date = s.get("interview date")
        obj.start_date = s.get("start date")
        obj.end_date = s.get("end date")
        obj.position_type = s.get("position type")
        obj.recruiter_email = s.get("recruiter email")
        obj.agreed_pay_rate = str(s.get("agreed pay rate"))
        obj.final_bill_rate = str(s.get("final bill rate"))

        db.add(obj)
        count += 1

    db.commit()
    return count