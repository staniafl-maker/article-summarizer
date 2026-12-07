// The server route: POST /api/summarize with { "url": "https://..." }
// Steps: check URL -> fetch page -> extract text -> AI summary -> save to Supabase.
import { NextResponse } from "next/server";
import { checkUrl, fetchArticleText } from "@/lib/extract";
import { summarize } from "@/lib/llm";
import { getDb } from "@/lib/db";

export const maxDuration = 60; // seconds Vercel lets this route run

export async function POST(request: Request) {
  let url: URL;
  let text: string;
  try {
    const body = await request.json().catch(() => ({}));
    url = checkUrl(String(body?.url ?? ""));
    text = await fetchArticleText(url);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }

  try {
    const summary = await summarize(text);
    const { data, error } = await getDb()
      .from("summaries")
      .insert({ url: url.toString(), summary })
      .select()
      .single();
    if (error) throw new Error(`Database error: ${error.message}`);
    return NextResponse.json(data);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
