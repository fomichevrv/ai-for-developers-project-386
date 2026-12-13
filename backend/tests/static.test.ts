import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

// A stand-in for the frontend production build (vite build output).
const indexHtml = `<!doctype html>
<html lang="ru">
  <head><title>Календарь звонков</title></head>
  <body><div id="root">Собранный фронтенд</div></body>
</html>
`;

describe("static", () => {
  let app: ReturnType<typeof buildApp>;
  let baseUrl: string;
  let distDir: string;

  beforeAll(async () => {
    distDir = await mkdtemp(path.join(tmpdir(), "call-calendar-dist-"));
    await writeFile(path.join(distDir, "index.html"), indexHtml);
    await mkdir(path.join(distDir, "assets"), { recursive: true });
    await writeFile(path.join(distDir, "assets", "app.js"), "console.log('app');");

    app = buildApp({ logger: false, frontendDist: distDir });
    await app.listen({ port: 0, host: "127.0.0.1" });
    const address = app.server.address();
    if (typeof address === "string" || address === null) {
      throw new Error("expected a TCP address");
    }
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await app.close();
    await rm(distDir, { recursive: true, force: true });
  });

  it("serves the built frontend index at /", async () => {
    const response = await fetch(`${baseUrl}/`);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(await response.text()).toContain("Собранный фронтенд");
  });

  it("serves the index for the booking page URL (SPA fallback)", async () => {
    const response = await fetch(`${baseUrl}/booking`);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(await response.text()).toContain("Собранный фронтенд");
  });

  it("keeps a JSON 404 for unknown api routes", async () => {
    const response = await fetch(`${baseUrl}/api/unknown`);

    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toContain("application/json");
    await expect(response.json()).resolves.toHaveProperty("message");
  });
});
