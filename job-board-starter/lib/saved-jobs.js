import { readFile, writeFile } from "node:fs/promises";

export function createSavedJobsStore(path = new URL("../saved-jobs.json", import.meta.url)) {
  let pending = Promise.resolve();

  function serialize(operation) {
    const result = pending.then(operation);
    pending = result.catch(() => {});
    return result;
  }

  async function readIds() {
    const ids = JSON.parse(await readFile(path, "utf8"));
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) {
      throw new Error("Saved jobs file must contain an array of job ids");
    }
    return ids;
  }

  async function writeIds(ids) {
    await writeFile(path, `${JSON.stringify(ids, null, 2)}\n`, "utf8");
  }

  return {
    list: () => serialize(readIds),
    add: (id) => serialize(async () => {
      const ids = await readIds();
      if (!ids.includes(id)) await writeIds([...ids, id]);
    }),
    remove: (id) => serialize(async () => {
      const ids = await readIds();
      const remainingIds = ids.filter((savedId) => savedId !== id);
      if (remainingIds.length !== ids.length) await writeIds(remainingIds);
    }),
  };
}
