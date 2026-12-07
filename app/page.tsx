// The page. It runs on the server: it reads every saved summary from Supabase
// and sends finished HTML to the browser, so no database key reaches the visitor.
import { getDb, type Summary } from "@/lib/db";
import SummarizeForm from "./SummarizeForm";

export const dynamic = "force-dynamic"; // read fresh data on every visit

export default async function Home() {
  const { data, error } = await getDb()
    .from("summaries")
    .select("id, url, summary, created_at")
    .order("created_at", { ascending: false });

  const summaries = (data ?? []) as Summary[];

  return (
    <main>
      <h1>Article Summarizer</h1>
      <p>Paste a link to an article. The server reads it and asks an AI for a short summary.</p>

      <SummarizeForm />

      <h2>Saved summaries ({summaries.length})</h2>
      {error && <p style={{ color: "crimson" }}>Could not load summaries: {error.message}</p>}
      {summaries.length === 0 && !error && <p>No summaries yet.</p>}
      <ul style={{ listStyle: "none", padding: 0 }}>
        {summaries.map((s) => (
          <li key={s.id} style={{ borderTop: "1px solid #ddd", padding: "1rem 0" }}>
            <a href={s.url} target="_blank" rel="noopener noreferrer">{s.url}</a>
            <p>{s.summary}</p>
            <small>{new Date(s.created_at).toLocaleString("en-US", { timeZone: "UTC" })} UTC</small>
          </li>
        ))}
      </ul>
    </main>
  );
}
