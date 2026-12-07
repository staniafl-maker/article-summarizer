# Article Summarizer

Paste a link to an article; the server fetches it, asks an LLM for a short summary, saves the
URL and summary to Postgres, and the page lists every saved summary.

- **Live app:** https://article-summarizer-virid.vercel.app
- **Architecture diagrams:** https://article-summarizer-virid.vercel.app/architecture.html
  (architecture, request/answer flow over time, key design decisions; source: [`public/architecture.html`](public/architecture.html))
- **Stack:** Next.js 16 (App Router) on Vercel · Supabase Postgres · Google Gemini API (`gemini-3.5-flash-lite`)
- All free tiers. No API keys in the browser.

## Architecture

For the full illustrated version (every request and its answer, step by step), see the
**[architecture page](https://article-summarizer-virid.vercel.app/architecture.html)**. Summary:

```mermaid
flowchart LR
    B["Browser<br/>(URL box + button)"] -- "POST /api/summarize {url}" --> R
    subgraph V["Vercel (server)"]
        R["Route handler<br/>app/api/summarize"]
        P["Page (server component)<br/>app/page.tsx"]
    end
    R -- "1. fetch HTML" --> W["Article website"]
    R -- "2. text → summary" --> G["Gemini API"]
    R -- "3. insert (secret key)" --> S[("Supabase Postgres<br/>summaries table")]
    P -- "select, newest first" --> S
    P -- "finished HTML" --> B
```

**What runs where**

| Part | Runs on | Job |
|---|---|---|
| `app/SummarizeForm.tsx` | Browser | The only client code. Sends the URL to our own route, then refreshes the list. Knows nothing about Gemini or Supabase. |
| `app/api/summarize/route.ts` | Server (Vercel Function) | Validates the URL → fetches the page → extracts text → calls the LLM → inserts the row. |
| `app/page.tsx` | Server | Reads all summaries from Supabase on every request and renders HTML. |
| `lib/extract.ts` | Server | Fetches the page (10 s timeout, 2 MB cap), blocks private/internal addresses, turns HTML into plain text (≤ 20k chars). |
| `lib/llm.ts` | Server | The **only** place the LLM is called. Switching to Claude means rewriting this one function. Model name is an env var. |
| `lib/db.ts` | Server | Supabase client with the secret key. |

**Where state lives:** only in the Supabase `summaries` table (`id`, `url`, `summary`, `created_at`).
The app itself is stateless, so every request can run on any server instance.

**Data flow:** browser → `POST /api/summarize` → article site → Gemini → Supabase insert → JSON back to
the browser → `router.refresh()` → the server page re-reads the table → new HTML with the new row on top.

## Security

- **Keys stay on the server.** `GEMINI_API_KEY` and `SUPABASE_SECRET_KEY` have no `NEXT_PUBLIC_` prefix,
  so Next.js never bundles them for the browser. (Checked: neither key appears in the page or its JS.)
  Locally they live in `.env.local` (git-ignored); in production they are Vercel environment variables marked *Sensitive*.
- **Two locks on the table** ([`supabase/migrations/`](supabase/migrations/)):
  1. **Grants:** visitors (`anon`) may only `SELECT`; the server role (`service_role`) may `SELECT` and `INSERT`.
  2. **Row Level Security** is on, with one policy: anyone may read. There is no insert/update/delete policy,
     so even a leaked public key could not write.
- **Untrusted input:** only `http(s)` URLs; `localhost` and private IP ranges are refused so visitors can't
  use the server to reach internal addresses. The LLM is told to treat article text as content, not instructions.

## How the MCPs were used (Claude Code)

Both MCP servers are configured in [`.mcp.json`](.mcp.json). The Supabase one is locked to this project
(`project_ref=…`) and limited to the `database`, `docs` and `development` tools.

**Supabase MCP**
- `apply_migration`: created the `summaries` table, the index, RLS and the read policy, then the grants.
- `execute_sql`: tested the rules from both sides inside rolled-back transactions
  (`set local role anon` → read OK, insert blocked; `set local role service_role` → insert OK).
  The first test failed even for reading: new Supabase projects don't auto-grant table access to API roles,
  so the explicit `GRANT` migration was added. That's why there are two migration files.
- `get_project_url`, `list_tables`, `list_migrations`: checked the connection and saved copies of the SQL into the repo.

**Vercel MCP**
- `list_teams`: found the team.
- `create_git_project`: created the Vercel project linked to this GitHub repo (pushes to `main` now auto-deploy).
- `create_project_env`: added `SUPABASE_URL`.
- `create_deployment`, `get_deployment`, `list_project_domains`: started the first production deploy, watched it reach `READY`, found the public domain.

**Done by hand, on purpose**
- Installing the Vercel GitHub app (GitHub requires the account owner; limited to this one repo).
- Pasting the two secret keys into the Vercel dashboard, so the secret values never passed through the AI chat.

## What I'd change at 100x traffic

1. **Rate limits and abuse.** There is no sign-in, so anyone can spend the LLM quota. Add per-IP rate
   limiting (e.g. Vercel Firewall rules or Upstash Redis) and a CAPTCHA or sign-in if needed.
2. **Don't summarize the same URL twice.** Normalize the URL, add a unique index, and return the saved
   summary if it exists: fewer LLM calls, faster answers.
3. **Make summarizing a background job.** Today the request waits for fetch + LLM (several seconds).
   At scale: insert a `pending` row, push a job to a queue (Supabase Queues / pgmq, or Vercel Queues),
   let a worker fill in the summary, and have the page show the status. This also handles LLM rate limits
   with retries and backoff instead of failed requests.
4. **Paginate and cache the list.** The page reads every row on every visit. Add pagination (`limit` +
   cursor on `created_at`), and cache the page, invalidating it when a new summary is saved.
5. **LLM capacity and fallback.** Move off the free tier, and add a second provider (e.g. Claude) behind
   the same `summarize()` function, used when the first one is overloaded.
6. **Better extraction and safety.** Use a real readability parser for messy pages, and resolve DNS before
   fetching so hostnames that point to private IPs are blocked too.
7. **Observability.** Structured logs, error alerts, and product events (PostHog) for summaries
   requested / failed / time taken, plus LLM cost per summary.

## Run it locally

```bash
npm install
# .env.local (never committed):
#   GEMINI_API_KEY=...
#   SUPABASE_URL=https://<project-ref>.supabase.co
#   SUPABASE_SECRET_KEY=sb_secret_...
#   GEMINI_MODEL=gemini-3.5-flash-lite   # optional
npm run dev   # http://localhost:3000
```

Apply the SQL in `supabase/migrations/` to your own Supabase project first.
