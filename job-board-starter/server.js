// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { loadJobs, searchJobs } from "./lib/jobs.js";
import { createSavedJobsStore } from "./lib/saved-jobs.js";

const PORT = Number(process.env.PORT ?? 3000);

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

export function createApp({ savedJobsPath } = {}) {
  const savedJobs = createSavedJobsStore(savedJobsPath);

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }
      if (req.method === "GET" && url.pathname === "/api/saved") {
        const [jobs, savedIds] = await Promise.all([loadJobs(), savedJobs.list()]);
        const jobsById = new Map(jobs.map((job) => [job.id, job]));
        return sendJson(res, 200, savedIds.map((id) => jobsById.get(id)).filter(Boolean));
      }
      if (req.method === "POST" && url.pathname === "/api/saved") {
        let body;
        try {
          const rawBody = await readRequestBody(req);
          body = JSON.parse(rawBody);
        } catch {
          return sendJson(res, 400, { error: "Request body must be valid JSON" });
        }
        if (typeof body?.jobId !== "string" || !body.jobId.trim()) {
          return sendJson(res, 400, { error: "jobId is required" });
        }
        const jobs = await loadJobs();
        const job = jobs.find((item) => item.id === body.jobId);
        if (!job) return sendJson(res, 404, { error: `Unknown job id: ${body.jobId}` });
        await savedJobs.add(body.jobId);
        return sendJson(res, 200, job);
      }
      const savedJobMatch = url.pathname.match(/^\/api\/saved\/([^/]+)$/);
      if (req.method === "DELETE" && savedJobMatch) {
        let jobId;
        try {
          jobId = decodeURIComponent(savedJobMatch[1]);
        } catch {
          return sendJson(res, 400, { error: "Invalid job id" });
        }
        const jobs = await loadJobs();
        if (!jobs.some((job) => job.id === jobId)) {
          return sendJson(res, 404, { error: `Unknown job id: ${jobId}` });
        }
        await savedJobs.remove(jobId);
        res.writeHead(204);
        return res.end();
      }
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

async function readRequestBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}
