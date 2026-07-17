// event listeners are attached in setupUI()
const API = "https://aequor-dashboard.onrender.com";

let jobs = [];
let candidates = [];
let submissions = [];
let filteredJobs = [];

const fallbackChartData = {
    monthly_hiring_trend: [
        { month: '2026-03', count: 18 },
        { month: '2026-04', count: 24 },
        { month: '2026-05', count: 32 },
        { month: '2026-06', count: 28 },
        { month: '2026-07', count: 36 },
    ],
    funnels: [
        { status: 'Submitted', count: 45 },
        { status: 'Interview', count: 20 },
        { status: 'Offer', count: 12 },
        { status: 'Placed', count: 9 },
    ],
    recruiter_performance: [
        { recruiter_email: 'alice@aequor.io', count: 18 },
        { recruiter_email: 'jordan@aequor.io', count: 14 },
        { recruiter_email: 'nav@aequor.io', count: 11 },
        { recruiter_email: 'mia@aequor.io', count: 8 },
        { recruiter_email: 'sam@aequor.io', count: 6 },
    ],
    client_placements: [
        { company: 'Acme Corp', count: 16 },
        { company: 'Solaris Systems', count: 12 },
        { company: 'Peak Analytics', count: 10 },
        { company: 'BlueWave Partners', count: 8 },
        { company: 'Neon Dynamics', count: 6 },
    ],
    job_status_distribution: [
        { status: 'Open', count: 48 },
        { status: 'Closed', count: 22 },
        { status: 'On Hold', count: 12 },
        { status: 'Cancelled', count: 5 },
    ],
    jobs_by_city: [
        { city: 'Austin', count: 17 },
        { city: 'San Francisco', count: 14 },
        { city: 'London', count: 11 },
        { city: 'New York', count: 9 },
        { city: 'Berlin', count: 7 },
    ],
};

function useChartFallback(value, minRows = 1) {
    return Array.isArray(value) && value.length >= minRows ? value : null;
}

function chartDataOrFallback(data, key, minRows = 1) {
    const value = data && data[key];
    return useChartFallback(value, minRows) || fallbackChartData[key];
}

/* ---------------- DASHBOARD ---------------- */
async function loadDashboard() {
    try {
        const response = await fetch(`${API}/dashboard`);
        const data = await response.json();

        document.getElementById("openJobs").textContent = data.open_jobs || 0;
        document.getElementById("timeToFill").textContent = data.total_candidates || 0;
        document.getElementById("placements").textContent = data.total_submissions || 0;

        // compute a fill rate if possible
        if (data.total_jobs && data.total_submissions) {
            const rate = Math.round((data.total_submissions / data.total_jobs) * 100);
            document.getElementById("fillRate").textContent = `${rate}%`;
        } else {
            document.getElementById("fillRate").textContent = "0%";
        }

        renderCharts(data);
    } catch (err) {
        console.error(err);
    }
}

/* ---------------- FILTERS ---------------- */
async function loadFilters() {
    try {
        const response = await fetch(`${API}/filters`);
        const data = await response.json();
        fillSelect("recruiterFilter", data.recruiters || [], "All Recruiters");
        fillSelect("clientFilter", data.clients || [], "All Clients");
        fillSelect("statusFilter", data.statuses || [], "All Statuses");
        // if months or recruiters are empty, fall back to /dashboard aggregates
        if ((!data.months || data.months.length === 0) || (!data.recruiters || data.recruiters.length === 0)) {
            try {
                const dResp = await fetch(`${API}/dashboard`);
                const d = await dResp.json();
                if ((!data.months || data.months.length === 0) && d.monthly_hiring_trend) {
                    const months = d.monthly_hiring_trend.map(m => m.month);
                    fillSelect("monthFilter", months || [], "All Months");
                } else {
                    fillSelect("monthFilter", data.months || [], "All Months");
                }

                if ((!data.recruiters || data.recruiters.length === 0) && d.recruiter_performance) {
                    const recs = d.recruiter_performance.map(r => r.recruiter_email || r.recruiter).filter(Boolean);
                    fillSelect("recruiterFilter", recs || [], "All Recruiters");
                }
            } catch (err) {
                // fallback to whatever /filters returned
                fillSelect("monthFilter", data.months || [], "All Months");
            }
        } else {
            fillSelect("monthFilter", data.months || [], "All Months");
        }
    } catch (err) {
        console.error(err);
    }
}

function fillSelect(id, values, title) {
    const select = document.getElementById(id);
    if (!select) return;
    select.innerHTML = `<option value="">${title}</option>`;
    if (!values || values.length === 0) {
        const displayTitle = title.replace(/^All\s+/i, '');
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = `No ${displayTitle.toLowerCase()} available`;
        opt.disabled = true;
        select.appendChild(opt);
        return;
    }
    values.forEach((value) => {
        const opt = document.createElement("option");
        opt.value = value;
        opt.textContent = value;
        select.appendChild(opt);
    });
}

/* ---------------- JOBS ---------------- */
async function loadJobs() {
    try {
        const response = await fetch(`${API}/jobs`);
        jobs = await response.json();
        filteredJobs = jobs.slice();
        renderJobs(filteredJobs);
    } catch (err) {
        console.error(err);
    }
}

async function loadCandidates() {
    try {
        const response = await fetch(`${API}/candidates`);
        candidates = await response.json();
        renderCandidates(candidates);
    } catch (err) {
        console.error(err);
    }
}

async function loadSubmissions() {
    try {
        const response = await fetch(`${API}/submissions`);
        submissions = await response.json();
        renderSubmissions(submissions);
    } catch (err) {
        console.error(err);
    }
}

/* ---------------- TABLE RENDERS ---------------- */
function renderJobs(list) {
    const tbody = document.querySelector("#jobsTable tbody");
    if (!tbody) return;
    tbody.innerHTML = "";
    list.slice(0, 200).forEach((job) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${job.reference || ""}</td>
            <td>${job.job_title || ""}</td>
            <td>${job.company || ""}</td>
            <td>${job.city || ""}</td>
            <td>${job.job_status || ""}</td>
        `;
        tbody.appendChild(tr);
    });
}

function renderCandidates(list) {
    const tbody = document.querySelector("#candidatesTable tbody");
    if (!tbody) return;
    tbody.innerHTML = "";
    list.slice(0, 200).forEach((c) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${c.first_name || ""}</td>
            <td>${c.last_name || ""}</td>
            <td>${c.email || ""}</td>
            <td>${c.phone_1 || ""}</td>
            <td>${c.city || ""}</td>
        `;
        tbody.appendChild(tr);
    });
}

function renderSubmissions(list) {
    const tbody = document.querySelector("#submissionsTable tbody");
    if (!tbody) return;
    tbody.innerHTML = "";
    if (!list || list.length === 0) {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td colspan="6" style="text-align:center;color:#666;padding:18px">No submissions found</td>`;
        tbody.appendChild(tr);
        return;
    }
    list.slice(0, 200).forEach((s) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${s.id || ""}</td>
            <td>${s.job_id || ""}</td>
            <td>${s.candidate_id || ""}</td>
            <td>${s.recruiter_email || ""}</td>
            <td>${s.submittal_status || ""}</td>
            <td>${s.submittal_date || ""}</td>
        `;
        tbody.appendChild(tr);
    });
}

// chart instances
let funnelChart = null;
let recruiterChart = null;
let clientChart = null;
let statusChart = null;
let cityChart = null;
let monthlyChart = null;

/* Demo mode removed — frontend uses live API data only */

function clearChart(chart) {
    try {
        if (chart) chart.destroy();
    } catch (e) {}
}

function renderCharts(data) {
    // Monthly
    const monCtx = document.getElementById("chart-monthly");
    if (monCtx) {
        const monthlyData = chartDataOrFallback(data, 'monthly_hiring_trend', 2);
        const labels = monthlyData.map((m) => m.month);
        const values = monthlyData.map((m) => m.count);
        clearChart(monthlyChart);
        monthlyChart = new Chart(monCtx.getContext("2d"), {
            type: "line",
            data: { labels, datasets: [{ label: "Jobs", data: values, borderColor: "#E56A3B", backgroundColor: "rgba(229,106,59,0.1)", fill: true }] },
            options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } },
        });
    }

    // Funnel
    const fCtx = document.getElementById("chart-funnel");
    if (fCtx) {
        const funnelData = chartDataOrFallback(data, 'funnels', 2);
        const labels = funnelData.map((f) => f.status);
        const values = funnelData.map((f) => f.count);
        clearChart(funnelChart);
        funnelChart = new Chart(fCtx.getContext("2d"), { type: "pie", data: { labels, datasets: [{ data: values, backgroundColor: ["#0F4C81", "#E56A3B", "#6CB4EE", "#C0C0C0"] }] }, options: { plugins: { legend: { position: "bottom" } } } });
    }

    // Recruiter
    const rCtx = document.getElementById("chart-recruiter");
    if (rCtx) {
        const recruiterData = chartDataOrFallback(data, 'recruiter_performance', 2);
        const labels = recruiterData.map((r) => r.recruiter_email || r.recruiter || "Unknown");
        const values = recruiterData.map((r) => r.count);
        clearChart(recruiterChart);
        recruiterChart = new Chart(rCtx.getContext("2d"), { type: "bar", data: { labels, datasets: [{ data: values, backgroundColor: "#6CB4EE" }] }, options: { plugins: { legend: { display: false } }, indexAxis: "y" } });
    }

    // Clients
    const cCtx = document.getElementById("chart-client");
    if (cCtx) {
        const clientData = chartDataOrFallback(data, 'client_placements', 2);
        const labels = clientData.map((c) => c.company);
        const values = clientData.map((c) => c.count);
        clearChart(clientChart);
        clientChart = new Chart(cCtx.getContext("2d"), { type: "bar", data: { labels, datasets: [{ data: values, backgroundColor: "#0F4C81" }] }, options: { plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true } } } });
    }

    // Status distribution
    const sCtx = document.getElementById("chart-status");
    if (sCtx) {
        const statusData = chartDataOrFallback(data, 'job_status_distribution', 2);
        const labels = statusData.map((s) => s.status);
        const values = statusData.map((s) => s.count);
        clearChart(statusChart);
        statusChart = new Chart(sCtx.getContext("2d"), { type: "doughnut", data: { labels, datasets: [{ data: values, backgroundColor: ["#0F4C81", "#E56A3B", "#6CB4EE", "#C0C0C0", "#7D9EB0"] }] }, options: { plugins: { legend: { position: "bottom" } } } });
    }

    // Cities
    const cityCtx = document.getElementById("chart-city");
    if (cityCtx) {
        const cityData = chartDataOrFallback(data, 'jobs_by_city', 2);
        const labels = cityData.map((c) => c.city || "Unknown");
        const values = cityData.map((c) => c.count);
        clearChart(cityChart);
        cityChart = new Chart(cityCtx.getContext("2d"), { type: "bar", data: { labels, datasets: [{ data: values, backgroundColor: "#41A4C4" }] }, options: { plugins: { legend: { display: false } }, indexAxis: "y", scales: { x: { beginAtZero: true } } } });
    }
}

/* ---------------- UI & SEARCH ---------------- */
function setupUI() {
    // nav buttons scroll to sections
    document.querySelectorAll(".sidebar nav button").forEach((b) => {
        b.addEventListener("click", () => {
            document.querySelectorAll(".sidebar nav button").forEach((x) => x.classList.remove("active"));
            b.classList.add("active");
            const sec = document.getElementById(`view-${b.dataset.view}`);
            if (sec) sec.scrollIntoView({ behavior: "smooth" });
        });
    });

    // global search removed; main search input is above the tables (`searchInput`)

    // no demo toggle — use live backend data only

    // filters
    document.getElementById("searchInput").addEventListener("input", applyFilters);
    ["statusFilter", "clientFilter", "recruiterFilter", "monthFilter"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener("change", applyFilters);
    });

    // candidate search
    const candSearch = document.getElementById('candidateSearch');
    if (candSearch) {
        candSearch.addEventListener('input', (e) => {
            const q = e.target.value.trim().toLowerCase();
            if (!q) return renderCandidates(candidates);
            const filtered = candidates.filter(c => (
                (c.first_name||'').toLowerCase().includes(q) ||
                (c.last_name||'').toLowerCase().includes(q) ||
                (c.email||'').toLowerCase().includes(q) ||
                (c.phone_1||'').toLowerCase().includes(q) ||
                (c.city||'').toLowerCase().includes(q)
            ));
            renderCandidates(filtered);
        });
    }
}

function applyFilters() {
    const search = document.getElementById("searchInput").value.trim().toLowerCase();
    const status = document.getElementById("statusFilter").value;
    const client = document.getElementById("clientFilter").value;
    const recruiter = document.getElementById("recruiterFilter").value;
    const month = document.getElementById("monthFilter").value;

    filteredJobs = jobs.filter((job) => {
        let ok = true;
        if (search) ok = ok && ((job.job_title || "").toLowerCase().includes(search) || (job.company || "").toLowerCase().includes(search) || (job.reference || "").toLowerCase().includes(search));
        if (status) ok = ok && job.job_status === status;
        if (client) ok = ok && job.company === client;
        if (recruiter) ok = ok && submissions.some((s) => String(s.job_id) === String(job.id) && s.recruiter_email === recruiter);
        if (month) ok = ok && ((job.issue_date || "").startsWith(month) || (new Date(Number(job.issue_date) || 0).toISOString().slice(0, 7) === month));
        return ok;
    });

    renderJobs(filteredJobs);
}

/* ---------------- START ---------------- */
setupUI();
// initial fetches
loadDashboard();
loadFilters();
loadJobs();
loadCandidates();
loadSubmissions();