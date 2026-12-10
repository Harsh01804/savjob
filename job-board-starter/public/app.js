const list = document.getElementById("jobs");
const savedList = document.getElementById("saved-jobs");
const search = document.getElementById("search");
const status = document.getElementById("status");
let savedJobs = [];
let currentJobs = [];

function describe(job) {
  return `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
}

async function request(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const body = await res.json();
    throw new Error(body.error || "Request failed");
  }
  return res.status === 204 ? null : res.json();
}

function renderJobs() {
  list.replaceChildren();
  for (const job of currentJobs) {
    const li = document.createElement("li");
    li.append(document.createTextNode(describe(job)));
    const button = document.createElement("button");
    const isSaved = savedJobs.some((savedJob) => savedJob.id === job.id);
    button.textContent = isSaved ? "Saved" : "Save";
    button.disabled = isSaved;
    button.addEventListener("click", async () => {
      try {
        await request("/api/saved", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jobId: job.id }),
        });
        await refreshSavedJobs();
        status.textContent = "Job saved.";
      } catch (error) {
        status.textContent = error.message;
      }
    });
    li.append(button);
    list.append(li);
  }
}

function renderSavedJobs() {
  savedList.replaceChildren();
  for (const job of savedJobs) {
    const li = document.createElement("li");
    li.append(document.createTextNode(describe(job)));
    const button = document.createElement("button");
    button.textContent = "Remove";
    button.addEventListener("click", async () => {
      try {
        await request(`/api/saved/${encodeURIComponent(job.id)}`, { method: "DELETE" });
        await refreshSavedJobs();
        status.textContent = "Job removed.";
      } catch (error) {
        status.textContent = error.message;
      }
    });
    li.append(button);
    savedList.append(li);
  }
}

async function refreshSavedJobs() {
  savedJobs = await request("/api/saved");
  renderSavedJobs();
  renderJobs();
}

async function show(query = "") {
  try {
    currentJobs = await request(`/api/jobs?q=${encodeURIComponent(query)}`);
    renderJobs();
  } catch (error) {
    status.textContent = error.message;
  }
}

search.addEventListener("input", () => show(search.value));
await Promise.all([show(), refreshSavedJobs()]);
