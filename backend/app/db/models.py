from sqlalchemy import Column, Integer, String, DateTime, BigInteger
from app.db.database import Base

class Job(Base):
    __tablename__ = "jobs"

    id = Column(BigInteger, primary_key=True, index=True, autoincrement=False)
    division_id = Column(BigInteger)
    company_id = Column(BigInteger)
    company = Column(String)
    reference = Column(String)
    job_title = Column(String)
    city = Column(String)
    state = Column(String)
    country = Column(String)
    department = Column(String)
    job_status = Column(String)
    job_type = Column(String)
    issue_date = Column(String)
    start_date = Column(String)
    end_date = Column(String)
    min_rate = Column(String)
    max_rate = Column(String)
    positions = Column(Integer)
    job_description = Column(String)

class Candidate(Base):
    __tablename__ = "candidates"

    id = Column(BigInteger, primary_key=True, index=True, autoincrement=False)
    first_name = Column(String)
    last_name = Column(String)
    email = Column(String)
    alternate_email = Column(String)
    phone_1 = Column(String)
    city = Column(String)
    state = Column(String)
    country = Column(String)
    available = Column(String)

class Submission(Base):
    __tablename__ = "submissions"

    id = Column(BigInteger, primary_key=True, index=True, autoincrement=False)
    job_id = Column(BigInteger)
    candidate_id = Column(BigInteger)
    submittal_status = Column(String)
    submittal_date = Column(String)
    interview_date = Column(String)
    start_date = Column(String)
    end_date = Column(String)
    position_type = Column(String)
    recruiter_email = Column(String)
    agreed_pay_rate = Column(String)
    final_bill_rate = Column(String)