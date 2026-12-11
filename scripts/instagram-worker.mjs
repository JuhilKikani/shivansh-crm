import { setTimeout } from "node:timers/promises";
import { loadEnvFile } from "node:process";

try { loadEnvFile(".env.local"); } catch (error) { if (error.code !== "ENOENT") throw error; }
const key = process.env.INSTAGRAM_WORKER_KEY;
const address = new URL(process.env.INSTAGRAM_WORKER_LOCAL_URL ?? "http://127.0.0.1:3000");
if (!key || !/^[0-9a-f]{64}$/i.test(key) || !["127.0.0.1", "localhost", "[::1]"].includes(address.hostname) ||
  address.protocol !== "http:" || address.pathname !== "/" || address.username || address.password || address.search || address.hash) {
  throw Error("Worker requires a private key and a loopback HTTP origin.");
}
const stop = new AbortController();
process.on("SIGINT", () => stop.abort());
process.on("SIGTERM", () => stop.abort());
while (!stop.signal.aborted) {
  try {
    const response = await fetch(new URL("/api/integrations/instagram/worker", address), {
      method: "POST", headers: { Authorization: "Bearer " + key }, redirect: "error",
      signal: AbortSignal.any([stop.signal, AbortSignal.timeout(25_000)]),
    });
    if (!response.ok) console.warn("Instagram worker received status", response.status);
    else {
      const result = await response.json();
      if (result.processed > 0) console.info("Instagram worker processed events", result.processed);
    }
  } catch { if (!stop.signal.aborted) console.warn("Instagram worker request did not complete."); }
  await setTimeout(30_000, undefined, { signal: stop.signal }).catch(() => {});
}
