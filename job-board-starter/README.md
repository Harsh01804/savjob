# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

## Run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

## What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page, and `/api/saved` manages saved jobs.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `lib/saved-jobs.js` and `saved-jobs.json`: persistent saved job IDs.
- `jobs.json`: the jobs.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

## Saved jobs

The page lets you save jobs and remove them from the Saved jobs list. The API
supports `POST /api/saved` with a `{ "jobId": "..." }` body, `GET /api/saved`,
and `DELETE /api/saved/:jobId`. Saved job IDs are stored in `saved-jobs.json`,
so they remain available after a server or page restart. Repeated saves are
deduplicated, and unknown job IDs return a 404 error.

Run the app with `npm start` and open http://localhost:3000. Run the tests with
`npm test`.

I chose a small JSON file instead of a database because this starter is a
single-process sample with no package dependencies. Next, I would add a
per-user saved list if the board gained accounts.

AI assistance was used to verify the changes made and were reviewed and verified with `npm test`.
