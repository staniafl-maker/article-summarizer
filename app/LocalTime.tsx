"use client";
// Shows a saved time in the viewer's own time zone.
// The server doesn't know the visitor's time zone, so it sends the UTC time first;
// once the page is running in the browser, this swaps it for local time.
import { useEffect, useState } from "react";

const FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
};

export default function LocalTime({ iso }: { iso: string }) {
  const [text, setText] = useState(() =>
    new Date(iso).toLocaleString("en-US", { ...FORMAT, timeZone: "UTC" })
  );

  useEffect(() => {
    setText(new Date(iso).toLocaleString(undefined, FORMAT)); // browser's own time zone
  }, [iso]);

  return <time dateTime={iso}>{text}</time>;
}
