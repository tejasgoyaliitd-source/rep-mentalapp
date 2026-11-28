# prompts/

Every LLM prompt lives here as a versioned Markdown file. No prompt strings inside components or API routes.

```
prompts/<name>.v<version>.md      e.g. classifier.v1.md, depth-judge.v1.md
```

- New version = new file. Never edit a shipped version in place; bump the version in the agent (`lib/ai/agents/*`) instead.
- Front matter between `---` lines: `name`, `version`, `model` (`small` or `large`), `changelog`.
- The body is the system prompt. User text is passed separately, wrapped in tags (`<ask>`, `<attempt>`), and the prompt tells the model to treat it as data.
- Every call logs `promptVersion`, so scores stay comparable across prompt changes.
- Tune with the evals: `pnpm eval:classifier` and `pnpm eval:depth`.
