require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL && process.env.DATABASE_URL.includes("sslmode=require")
    ? { rejectUnauthorized: false }
    : undefined,
});

pool.on("error", (err) => {
  console.error("Unexpected database client error:", err);
});

async function tableExists(tableName) {
  try {
    const result = await pool.query(
      "SELECT to_regclass($1) AS table_name",
      [`public.${tableName}`]
    );
    return Boolean(result.rows[0]?.table_name);
  } catch (err) {
    console.error(`Unable to check table ${tableName}:`, err.message);
    return false;
  }
}

async function testConnection() {
  try {
    const client = await pool.connect();
    await client.query("SELECT 1");
    client.release();
    console.log("Connected to PostgreSQL successfully.");
  } catch (err) {
    console.error("Database connection failed:", err.message);
  }
}

testConnection();

app.get("/jobs", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, division_id, company_id, company, reference, job_title, city, state, country,
             department, job_status, job_type, issue_date, start_date, end_date,
             min_rate, max_rate, positions, job_description
      FROM jobs
      ORDER BY id DESC
      LIMIT 100
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching jobs:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get("/candidates", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM candidates
      ORDER BY id DESC
      LIMIT 100
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching candidates:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get("/submissions", async (req, res) => {
  try {
    const exists = await tableExists("submissions");
    if (!exists) {
      return res.json([]);
    }

    const result = await pool.query(`
      SELECT *
      FROM submissions
      ORDER BY id DESC
      LIMIT 100
    `);
    res.json(result.rows || []);
  } catch (err) {
    console.error("Error fetching submissions:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get("/dashboard", async (req, res) => {
  try {
    const jobsExists = await tableExists("jobs");
    const candidatesExists = await tableExists("candidates");
    const submissionsExists = await tableExists("submissions");

    let totalJobs = 0;
    let openJobs = 0;
    let totalCandidates = 0;
    let totalSubmissions = 0;

    if (jobsExists) {
      const jobsResult = await pool.query(`
        SELECT
          COUNT(*)::int AS total_jobs,
          COUNT(*) FILTER (WHERE LOWER(COALESCE(job_status, '')) = 'open')::int AS open_jobs
        FROM jobs
      `);
      totalJobs = jobsResult.rows[0]?.total_jobs || 0;
      openJobs = jobsResult.rows[0]?.open_jobs || 0;
    }

    if (candidatesExists) {
      const candidatesResult = await pool.query(`
        SELECT COUNT(*)::int AS total_candidates
        FROM candidates
      `);
      totalCandidates = candidatesResult.rows[0]?.total_candidates || 0;
    }

    if (submissionsExists) {
      const submissionsResult = await pool.query(`
        SELECT COUNT(*)::int AS total_submissions
        FROM submissions
      `);
      totalSubmissions = submissionsResult.rows[0]?.total_submissions || 0;
    }

    // additional aggregates for dashboard
    let funnels = [];
    let recruiter_performance = [];
    let client_placements = [];
    let job_status_distribution = [];
    let jobs_by_city = [];
    let monthly_hiring_trend = [];

    if (submissionsExists) {
      try {
        const funnelsRes = await pool.query(`
          SELECT COALESCE(submittal_status, 'Unknown') AS status, COUNT(*)::int AS count
          FROM submissions
          GROUP BY status
          ORDER BY count DESC
        `);
        funnels = funnelsRes.rows;
      } catch (err) {
        console.error('Error computing funnels:', err.message);
      }

      try {
        const recRes = await pool.query(`
          SELECT recruiter_email, COUNT(*)::int AS count
          FROM submissions
          WHERE recruiter_email IS NOT NULL AND recruiter_email <> ''
          GROUP BY recruiter_email
          ORDER BY count DESC
          LIMIT 10
        `);
        recruiter_performance = recRes.rows;
      } catch (err) {
        console.error('Error computing recruiter performance:', err.message);
      }

      try {
        const clientRes = await pool.query(`
          SELECT j.company, COUNT(s.*)::int AS count
          FROM submissions s
          LEFT JOIN jobs j ON s.job_id = j.id
          WHERE j.company IS NOT NULL AND j.company <> ''
          GROUP BY j.company
          ORDER BY count DESC
          LIMIT 10
        `);
        client_placements = clientRes.rows.map(r => ({ company: r.company, count: r.count }));
      } catch (err) {
        console.error('Error computing client placements:', err.message);
      }
    }

    if (jobsExists) {
      try {
        const statusRes = await pool.query(`
          SELECT COALESCE(job_status, 'Unknown') AS status, COUNT(*)::int AS count
          FROM jobs
          GROUP BY status
          ORDER BY count DESC
        `);
        job_status_distribution = statusRes.rows;
      } catch (err) {
        console.error('Error computing job status distribution:', err.message);
      }

      try {
        const cityRes = await pool.query(`
          SELECT COALESCE(city, 'Unknown') AS city, COUNT(*)::int AS count
          FROM jobs
          GROUP BY city
          ORDER BY count DESC
          LIMIT 10
        `);
        jobs_by_city = cityRes.rows;
      } catch (err) {
        console.error('Error computing jobs by city:', err.message);
      }

      try {
        const monthsRes = await pool.query(`
          SELECT month, COUNT(*)::int AS count FROM (
            SELECT CASE
              WHEN issue_date ~ '^[0-9]{4}-[0-9]{2}' THEN SUBSTRING(issue_date FROM 1 FOR 7)
              WHEN issue_date ~ '^[0-9]{10,13}$' THEN to_char(to_timestamp((issue_date::bigint)/1000),'YYYY-MM')
              ELSE NULL
            END AS month
            FROM jobs
            WHERE issue_date IS NOT NULL AND issue_date <> ''
          ) t
          WHERE month IS NOT NULL
          GROUP BY month
          ORDER BY month
        `);
        monthly_hiring_trend = monthsRes.rows;
      } catch (err) {
        console.error('Error computing monthly trend:', err.message);
      }
    }

    res.json({
      total_jobs: totalJobs,
      open_jobs: openJobs,
      total_candidates: totalCandidates,
      total_submissions: totalSubmissions,
      funnels,
      recruiter_performance,
      client_placements,
      job_status_distribution,
      jobs_by_city,
      monthly_hiring_trend,
    });
  } catch (err) {
    console.error("Error preparing dashboard data:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get("/filters", async (req, res) => {
  try {
    const jobsExists = await tableExists("jobs");
    const submissionsExists = await tableExists("submissions");

    const recruiters = submissionsExists
      ? (await pool.query(`
          SELECT DISTINCT recruiter_email
          FROM submissions
          WHERE recruiter_email IS NOT NULL AND recruiter_email <> ''
          ORDER BY recruiter_email
        `)).rows.map((row) => row.recruiter_email)
      : [];

    const clients = jobsExists
      ? (await pool.query(`
          SELECT DISTINCT company
          FROM jobs
          WHERE company IS NOT NULL AND company <> ''
          ORDER BY company
        `)).rows.map((row) => row.company)
      : [];

    const statuses = jobsExists
      ? (await pool.query(`
          SELECT DISTINCT job_status
          FROM jobs
          WHERE job_status IS NOT NULL AND job_status <> ''
          ORDER BY job_status
        `)).rows.map((row) => row.job_status)
      : [];

    const months = jobsExists
      ? (await pool.query(`
          SELECT month FROM (
            SELECT CASE
              WHEN issue_date ~ '^[0-9]{4}-[0-9]{2}' THEN SUBSTRING(issue_date FROM 1 FOR 7)
              WHEN issue_date ~ '^[0-9]{10,13}$' THEN to_char(to_timestamp((issue_date::bigint)/1000),'YYYY-MM')
              ELSE NULL
            END AS month
            FROM jobs
            WHERE issue_date IS NOT NULL AND issue_date <> ''
          ) t
          WHERE month IS NOT NULL
          GROUP BY month
          ORDER BY month
        `)).rows.map((row) => row.month).filter(Boolean)
      : [];

    res.json({
      recruiters,
      clients,
      statuses,
      months,
    });
  } catch (err) {
    console.error("Error preparing filters:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.listen(port, () => {
  console.log(`Node server running on port ${port}`);
});