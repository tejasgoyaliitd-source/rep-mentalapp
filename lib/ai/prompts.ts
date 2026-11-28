import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { ModelSize } from "@/lib/ai/client";

export interface LoadedPrompt {
  name: string;
  version: string;
  model: ModelSize;
  /** Markdown body after the front matter: the system instructions. */
  body: string;
}

const cache = new Map<string, LoadedPrompt>();

/**
 * Load prompts/<name>.v<version>.md. Front matter is a simple `key: value` block
 * between `---` lines. Files are traced into the deploy via next.config `outputFileTracingIncludes`.
 */
export function loadPrompt(name: string, version: number): LoadedPrompt {
  const file = `${name}.v${version}.md`;
  const hit = cache.get(file);
  if (hit) return hit;

  const raw = readFileSync(join(process.cwd(), "prompts", file), "utf8").replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  if (!match) throw new Error(`prompts/${file} is missing its --- front matter block`);

  const meta = Object.fromEntries(
    match[1]
      .split("\n")
      .map((line) => /^(\w+):\s*(.+)$/.exec(line))
      .filter((m): m is RegExpExecArray => m !== null)
      .map((m) => [m[1], m[2].trim()]),
  );
  const model = meta.model === "large" ? "large" : "small";

  const prompt: LoadedPrompt = {
    name,
    version: `${name}.v${version}`,
    model,
    body: match[2].trim(),
  };
  cache.set(file, prompt);
  return prompt;
}
