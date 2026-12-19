/**
 * GridUnfurl edge worker.
 *
 * Only /api/* reaches this code (see run_worker_first in wrangler.jsonc);
 * every other request is served straight from the static export in ./out.
 *
 * /api/visits  GET  -> { count }   current homepage-visit total
 *              POST -> { count }   count one homepage open, return the new total
 *
 * The count lives in a single Durable Object, so increments are atomic.
 * Nothing about the visitor is stored: no IP, no cookie, no user agent.
 */
import { DurableObject } from "cloudflare:workers";

type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> };
  VISITS: {
    idFromName(name: string): unknown;
    get(id: unknown): { fetch(request: Request): Promise<Response> };
  };
  /** Optional real starting total (e.g. homepage views before the counter existed). */
  VISITS_START?: string;
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== "/api/visits") return env.ASSETS.fetch(request);
    if (request.method !== "GET" && request.method !== "POST") return json({ error: "Method not allowed" }, 405);

    // Only count opens coming from our own pages.
    if (request.method === "POST") {
      const origin = request.headers.get("origin");
      if (!origin || new URL(origin).host !== url.host) return json({ error: "Forbidden" }, 403);
    }

    const counter = env.VISITS.get(env.VISITS.idFromName("homepage"));
    return counter.fetch(new Request(`https://counter/${request.method === "POST" ? "hit" : "read"}`, {
      method: "POST",
      headers: { "x-client": request.headers.get("cf-connecting-ip") ?? "" },
    }));
  },
};

export class VisitCounter extends DurableObject<Env> {
  /** In-memory only: stops one client inflating the count by hammering the endpoint. */
  private recent = new Map<string, number>();

  async fetch(request: Request): Promise<Response> {
    const action = new URL(request.url).pathname.slice(1);
    const start = Number.parseInt(this.env.VISITS_START ?? "0", 10) || 0;
    let count = (await this.ctx.storage.get<number>("count")) ?? start;

    if (action === "hit") {
      const client = request.headers.get("x-client") ?? "";
      const now = Date.now();
      const last = this.recent.get(client) ?? 0;
      if (now - last > 2000) {
        count += 1;
        await this.ctx.storage.put("count", count);
      }
      this.recent.set(client, now);
      if (this.recent.size > 5000) this.recent.clear();
    }
    return json({ count });
  }
}
