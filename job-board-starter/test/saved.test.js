import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

async function withApp(run) {
  const directory = await mkdtemp(join(tmpdir(), "job-board-saved-"));
  const savedJobsPath = join(directory, "saved-jobs.json");
  await writeFile(savedJobsPath, "[]\n");
  let server;
  async function startServer() {
    server = createApp({ savedJobsPath });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    return `http://127.0.0.1:${server.address().port}`;
  }
  async function stopServer() {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
  let baseUrl = await startServer();
  try {
    await run({
      baseUrl,
      savedJobsPath,
      restart: async () => {
        await stopServer();
        baseUrl = await startServer();
        return baseUrl;
      },
    });
  } finally {
    await stopServer();
    await rm(directory, { recursive: true, force: true });
  }
}

test("saved jobs can be added, listed once, removed, and persist", async () => {
  await withApp(async ({ baseUrl, savedJobsPath, restart }) => {
    const firstSave = await fetch(`${baseUrl}/api/saved`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "j1" }),
    });
    assert.equal(firstSave.status, 200);
    assert.equal((await firstSave.json()).id, "j1");

    await fetch(`${baseUrl}/api/saved`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "j1" }),
    });
    const listed = await fetch(`${baseUrl}/api/saved`);
    assert.deepEqual((await listed.json()).map((job) => job.id), ["j1"]);
    assert.deepEqual(JSON.parse(await readFile(savedJobsPath, "utf8")), ["j1"]);
    const restartedUrl = await restart();
    assert.deepEqual((await (await fetch(`${restartedUrl}/api/saved`)).json()).map((job) => job.id), ["j1"]);

    const removed = await fetch(`${restartedUrl}/api/saved/j1`, { method: "DELETE" });
    assert.equal(removed.status, 204);
    assert.deepEqual(await (await fetch(`${restartedUrl}/api/saved`)).json(), []);
  });
});

test("unknown job ids and invalid requests return clear client errors", async () => {
  await withApp(async ({ baseUrl }) => {
    const unknown = await fetch(`${baseUrl}/api/saved`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "missing" }),
    });
    assert.equal(unknown.status, 404);
    assert.match((await unknown.json()).error, /Unknown job id: missing/);

    const invalidJson = await fetch(`${baseUrl}/api/saved`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    });
    assert.equal(invalidJson.status, 400);
    assert.match((await invalidJson.json()).error, /valid JSON/);

    const missingId = await fetch(`${baseUrl}/api/saved`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(missingId.status, 400);
    assert.match((await missingId.json()).error, /jobId is required/);
  });
});
