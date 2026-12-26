// Local stand-in for Vercel: the page at /, files from public/ everywhere else.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { GET } from "./api/index.js";

const port = process.env.PORT ?? 3000;
createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (path === "/") {
    const answer = await GET();
    res.writeHead(answer.status, Object.fromEntries(answer.headers));
    return res.end(await answer.text());
  }
  const file = await readFile(new URL(`./public${path}`, import.meta.url)).catch(() => null);
  res.writeHead(file ? 200 : 404).end(file);
}).listen(port, () => console.log(`http://localhost:${port}`));
