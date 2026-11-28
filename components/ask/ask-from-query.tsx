"use client";

import { useSearchParams } from "next/navigation";

import { AskScreen } from "@/components/ask/ask-screen";

/** /ask?q=… pre-fills the box (from home's "start a rep" buttons). Never auto-submits. */
export function AskFromQuery() {
  const q = useSearchParams().get("q") ?? "";
  return <AskScreen key={q} initialAsk={q.slice(0, 4000)} />;
}
