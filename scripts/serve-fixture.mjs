import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const port = Number(process.env.PORT ?? 8787);

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");

  if (url.pathname === "/__health") {
    response.writeHead(200, { "content-type": "text/plain" });
    response.end("ok");
    return;
  }

  // Simulates a request that Brave Shields would block or fail.
  if (
    url.pathname.startsWith("/pagead2/") ||
    url.pathname.startsWith("/adblock-probe") ||
    url.pathname.startsWith("/popunder.gif")
  ) {
    response.writeHead(404, { "content-type": "text/plain" });
    response.end("blocked by fixture");
    return;
  }

  const safePath = normalize(url.pathname).replace(/^(\.\.[/\\])+/, "");
  const file = join(root, safePath);

  try {
    const body = await readFile(file);
    response.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404, { "content-type": "text/plain" });
    response.end("not found");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`fixture server: http://127.0.0.1:${port}/tests/fixtures/detector.html`);
  console.log(`wall removal:  http://127.0.0.1:${port}/tests/fixtures/detector.html?forceWall=1&reInject=1`);
});
