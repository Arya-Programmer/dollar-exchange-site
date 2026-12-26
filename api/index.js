import { loadRates } from "../lib/rates.js";
import { page } from "../lib/page.js";

export async function GET() {
  try {
    const data = await loadRates();
    return html(page(data), 200, {
      // The browser always asks; Vercel's edge answers at once and refreshes behind it.
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Vercel-CDN-Cache-Control": "max-age=60, stale-while-revalidate=86400, stale-if-error=86400",
    });
  } catch (error) {
    console.error("Could not load rates:", error);
    return html("<!doctype html><meta charset=utf-8><title>Dollar rate</title><p>Rates are unavailable right now. Please try again in a minute.", 503, {
      "Cache-Control": "no-store",
    });
  }
}

const html = (body, status, headers) =>
  new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", ...headers } });
