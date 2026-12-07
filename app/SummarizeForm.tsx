"use client";
// The only part that runs in the browser: the URL box and button.
// It sends the URL to our own server route; it never talks to Gemini or Supabase directly.
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function SummarizeForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      setUrl("");
      router.refresh(); // re-read the list from Supabase
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "1rem 0" }}>
      <input
        type="url"
        required
        placeholder="https://example.com/article"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        style={{ flex: 1, minWidth: 240, padding: 8 }}
      />
      <button type="submit" disabled={loading} style={{ padding: "8px 16px" }}>
        {loading ? "Summarizing…" : "Summarize"}
      </button>
      {error && <p style={{ color: "crimson", width: "100%" }}>{error}</p>}
    </form>
  );
}
