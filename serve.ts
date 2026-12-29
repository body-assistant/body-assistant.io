/* Look at the built website on your computer: npm start
 *
 * To open it on a phone in the same network: npm start -- --phone */
import { createServer, type Server } from "node:http";
import { readFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { extname, join, normalize } from "node:path";
import type { AddressInfo } from "node:net";

const PUBLIC = join(import.meta.dirname, "public");
const TYPES: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
};

/** Starts the server and gives back its port. Port 0 takes any free one. */
export async function serve(port: number, host = "127.0.0.1"): Promise<{ server: Server; port: number }> {
  const server = createServer(async (request, response) => {
    try {
      const path = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
      // normalize() keeps the path inside public/
      const file = join(PUBLIC, normalize(path), path.endsWith("/") ? "index.html" : "");
      const body = await readFile(file);
      response.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Cache-Control": "no-cache" });
      response.end(body);
    } catch {
      response.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      response.end(await readFile(join(PUBLIC, "404.html")).catch(() => "Not found. Run npm run build first."));
    }
  });
  await new Promise<void>((done, failed) => server.once("error", failed).listen(port, host, done));
  return { server, port: (server.address() as AddressInfo).port };
}

if (import.meta.main) {
  const phone = process.argv.includes("--phone");
  const { port } = await serve(8000, phone ? "0.0.0.0" : "127.0.0.1");
  console.log(`http://localhost:${port}`);
  if (phone) {
    for (const address of Object.values(networkInterfaces()).flat()) {
      if (address?.family === "IPv4" && !address.internal) console.log(`http://${address.address}:${port}`);
    }
  }
}
