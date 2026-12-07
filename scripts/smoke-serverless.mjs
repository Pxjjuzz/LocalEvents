import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

process.env.DATABASE_PATH = ":memory:";
process.env.VERCEL = "1";
process.env.SKIP_SEED = "false";

const deployment = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
const service = deployment.services.server;
const entrypoint = new URL(`../${service.root}/${service.entrypoint}`, import.meta.url);
const { default: handler } = await import(entrypoint.href);
const server = createServer(handler);
await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolve);
});

try {
  const origin = `http://127.0.0.1:${server.address().port}`;
  for (const path of ["/api/health", "/api/meta", "/api/search", "/api/recommendations?surface=home"]) {
    const response = await fetch(`${origin}${path}`);
    const body = await response.json();
    assert.equal(response.status, 200, `${path}: ${JSON.stringify(body)}`);
    if (path === "/api/health") assert.equal(body.ok, true);
    console.log(`PASS ${path}`);
  }
} finally {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    server.closeAllConnections();
  });
}
