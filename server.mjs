// Tiny demo server: serves the UI and exposes circle state.
// Run: npm start  ->  http://localhost:3000
import http from "node:http";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("./public/index.html", import.meta.url), "utf8");
http
  .createServer((req, res) => {
    if (req.url === "/" || req.url === "/index.html") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end(html);
    } else {
      res.writeHead(404).end("not found");
    }
  })
  .listen(3000, () => console.log("ArisanOrbit demo at http://localhost:3000"));
