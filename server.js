const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const HOST = "127.0.0.1";
const PORT = 4173;
const ROOT = __dirname;
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp"
};

function sendJson(response, status, value) {
  const body = Buffer.from(JSON.stringify(value));
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Length": body.length,
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(body);
}

async function serveFile(requestPath, response, headOnly) {
  const filePath = path.resolve(ROOT, `.${requestPath}`);
  const relativePath = path.relative(ROOT, filePath);
  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    sendJson(response, 404, { error: "File not found." });
    return;
  }

  try {
    const content = await fs.readFile(filePath);
    response.writeHead(200, {
      "Cache-Control": filePath.endsWith(".json") ? "no-store" : "no-cache",
      "Content-Length": content.length,
      "Content-Type": MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff"
    });
    response.end(headOnly ? undefined : content);
  } catch (error) {
    if (error.code === "ENOENT") {
      sendJson(response, 404, { error: "File not found." });
      return;
    }
    throw error;
  }
}

async function route(request, response) {
  const url = new URL(request.url, `http://${HOST}:${PORT}`);
  const pathname = decodeURIComponent(url.pathname);

  if (request.method === "GET" && pathname === "/api/products") {
    await serveFile("/products.json", response, false);
    return;
  }
  if (request.method === "GET" && pathname === "/api/settings") {
    await serveFile("/site-settings.json", response, false);
    return;
  }
  if (pathname.startsWith("/api/")) {
    sendJson(response, 404, { error: "API route not found." });
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end("Method not allowed.");
    return;
  }
  const filePath = pathname === "/" ? "/index.html" : pathname === "/admin" ? "/admin.html" : pathname;
  await serveFile(filePath, response, request.method === "HEAD");
}

const server = http.createServer((request, response) => {
  route(request, response).catch((error) => {
    console.error("Request failed:", error);
    if (!response.writableEnded) sendJson(response, 500, { error: "The local server could not complete this request." });
  });
});

server.listen(PORT, HOST, () => {
  console.log(`TGX Wooding preview: http://${HOST}:${PORT}`);
  console.log(`TGX DEPARTMENT: http://${HOST}:${PORT}/admin.html`);
});
