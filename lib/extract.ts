// Fetch a web page and turn its HTML into plain text for the AI.

const MAX_HTML_BYTES = 2_000_000; // ignore anything after ~2 MB
const MAX_TEXT_CHARS = 20_000; // enough for a summary, keeps the AI request small

export function checkUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new Error("That is not a valid URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http and https links are allowed.");
  }
  // Don't let visitors make our server call private/internal addresses.
  const host = url.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(host) ||
    host.startsWith("[")
  ) {
    throw new Error("That address is not allowed.");
  }
  return url;
}

export async function fetchArticleText(url: URL): Promise<string> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; ArticleSummarizer/1.0)" },
      redirect: "follow",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    // Record the technical reason (e.g. ECONNRESET, ENOTFOUND) in the server logs.
    const cause = (err as { cause?: { code?: string; message?: string } })?.cause;
    console.error(
      `fetch failed for ${url.hostname}: ${(err as Error)?.name} ${cause?.code ?? cause?.message ?? ""}`
    );
    if ((err as Error)?.name === "TimeoutError") {
      throw new Error(
        "That site didn't respond within 10 seconds. Some sites block automated readers. Try another link."
      );
    }
    throw new Error(
      "Could not reach that page. The site may be down, or it may block automated readers. Try another link."
    );
  }
  if ([401, 403, 429].includes(response.status)) {
    throw new Error(
      `That site refused automated access (error ${response.status}). Some sites block automated readers. Try another link.`
    );
  }
  if (!response.ok) throw new Error(`The page answered with error ${response.status}.`);

  const type = response.headers.get("content-type") ?? "";
  if (!type.includes("text/html")) throw new Error("That link is not a web page (HTML).");

  const html = (await response.text()).slice(0, MAX_HTML_BYTES);
  const text = htmlToText(html);
  if (text.length < 200) throw new Error("Could not find enough article text on that page.");
  return text.slice(0, MAX_TEXT_CHARS);
}

function htmlToText(html: string): string {
  // Prefer the <article> or <main> part of the page if there is one.
  const main =
    html.match(/<article[\s\S]*?<\/article>/i)?.[0] ??
    html.match(/<main[\s\S]*?<\/main>/i)?.[0] ??
    html;

  return main
    .replace(/<(script|style|noscript|svg|nav|header|footer|aside|form)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&rsquo;|&lsquo;/g, "'")
    .replace(/&[a-z0-9#]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}
