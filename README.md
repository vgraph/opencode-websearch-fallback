<h1 align="center">opencode-websearch-fallback</h1>

<p align="center">
  <strong>Resilient web search fallback chain for <a href="https://opencode.ai">OpenCode</a>.</strong><br>
  Keep searching when a provider is rate-limited, blocked, down, or simply returns nothing.
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-22c55e?style=flat-square"></a>
  <a href="https://opencode.ai/docs/build/plugins/"><img alt="OpenCode plugin" src="https://img.shields.io/badge/OpenCode-plugin-111827?style=flat-square"></a>
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-language-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <a href="https://github.com/vgraph/opencode-websearch-fallback/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/vgraph/opencode-websearch-fallback?style=flat-square&logo=github"></a>
</p>

<p align="center">
  <a href="README.md">English</a> | <a href="README.ru.md">Русский</a>
</p>

## Overview

`opencode-websearch-fallback` is an [OpenCode](https://opencode.ai) plugin that adds a new web search provider called **Fallback chain** (`fallback`). Instead of relying on a single search backend, it walks through a configurable chain of providers and returns the first non-empty set of results.

If a provider is rate-limited, rejects the request, goes down, or returns no matches, the next provider is tried automatically.

**Default chain:**

`firecrawl` → `tinyfish` → `tavily` → `exa` → `parallel`

```mermaid
flowchart TD
    Q[Search query] --> P1[firecrawl]
    P1 -->|non-empty results| R[Return normalized results]
    P1 -->|error or empty| P2[tinyfish]
    P2 -->|non-empty results| R
    P2 -->|error or empty| P3[tavily]
    P3 -->|non-empty results| R
    P3 -->|error or empty| P4[exa]
    P4 -->|non-empty results| R
    P4 -->|error or empty| P5[parallel]
    P5 -->|non-empty results| R
    P5 -->|error or empty| E[Throw aggregated error]
```

When the plugin loads, it:

1. Registers the `fallback` web search provider named **Fallback chain**.
2. Sets it as the default web search provider.

## Features

- **Ordered failover** — tries providers one by one and stops at the first non-empty result set.
- **Empty results count as failure** — an empty result array moves on to the next provider.
- **Error isolation** — thrown errors are recorded and do not interrupt the rest of the chain.
- **Aggregated diagnostics** — when everything fails, the error lists each provider and its failure reason.
- **Abort-aware** — respects the search abort signal between attempts.
- **Normalized results** — returns a consistent `{ url, title?, content?, time }` shape.
- **No extra API keys** — the plugin adds no credentials of its own; providers are handled by OpenCode.
- **Single-file plugin** — plain TypeScript, no build step required.

## Installation

### Requirements

- OpenCode V2 (uses the `@opencode/plugin` API).
- The search providers you want to use must be available in your OpenCode setup. If a provider is not configured, its call fails and the chain continues to the next one.

### Clone into the plugins directory

OpenCode auto-discovers plugins in `~/.config/opencode/plugins/`. Clone the repository into a subdirectory there.

**macOS / Linux / Git Bash:**

```bash
git clone https://github.com/vgraph/opencode-websearch-fallback.git \
  ~/.config/opencode/plugins/websearch-fallback
```

**Windows PowerShell:**

```powershell
git clone https://github.com/vgraph/opencode-websearch-fallback.git `
  "$env:USERPROFILE\.config\opencode\plugins\websearch-fallback"
```

No install or build step is needed. OpenCode reloads plugins from config changes automatically; run `/reload` in OpenCode if you want to force a reload.

### Optional: select the provider explicitly

The plugin already makes `fallback` the default. To pin it explicitly, add this to `opencode.jsonc`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "websearch": {
    "provider": "fallback"
  }
}
```

## Configuration

The provider order is defined at the top of [`index.ts`](index.ts):

```ts
const PROVIDER_ORDER = ["firecrawl", "tinyfish", "tavily", "exa", "parallel"] as const
```

Reorder, remove, or add provider IDs to customize the chain. The first entry is tried first. The plugin does not define separate configuration options.

## Result shape

Only non-empty result arrays are returned. Both top-level `response.results` and nested `response.data.results` are supported and normalized to:

```ts
{
  url: string
  title?: string
  content?: string
  time: {
    published?: number
  }
}
```

## Failure handling

| Situation | Behavior |
| --- | --- |
| Provider returns non-empty results | Results are returned immediately |
| Provider throws (403, 429, 5xx, network error, etc.) | Failure is recorded and the next provider is tried |
| Provider returns no results | Recorded as `<provider>: empty results`; the next provider is tried |
| Search is aborted between attempts | Throws `Websearch fallback chain aborted` |
| All providers fail | Throws `All websearch providers failed: <provider>: <reason>; ...` |

## Limitations

- The chain is static and ordered: no latency scoring, retries, caching, or circuit breaker.
- Each provider is tried at most once per search.
- Provider credentials, quotas, and rate limits are managed by OpenCode and the providers themselves.
- Built for the OpenCode V2 plugin API only.

## Development

```bash
git clone https://github.com/vgraph/opencode-websearch-fallback.git
cd opencode-websearch-fallback
npm install
```

`npm install` is optional and only needed for editor/type tooling. There is no build output: edit `index.ts`, place the directory under `~/.config/opencode/plugins/`, and run `/reload` in OpenCode to apply changes.

## License

[MIT](LICENSE) © 2026 vgraph
