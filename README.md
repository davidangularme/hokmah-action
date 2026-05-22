# Hokmah — Architectural Impact Analysis (GitHub Action)

[![GitHub Marketplace](https://img.shields.io/badge/Marketplace-Hokmah-863bff?logo=github)](https://github.com/marketplace/actions/hokmah-architectural-impact-analysis)
[![VS Code Marketplace](https://img.shields.io/visual-studio-marketplace/v/CatalystAIResearch.hokmah?label=VS%20Code&color=863bff)](https://marketplace.visualstudio.com/items?itemName=CatalystAIResearch.hokmah)
[![Open VSX](https://img.shields.io/open-vsx/v/CatalystAIResearch/hokmah?color=863bff)](https://open-vsx.org/extension/CatalystAIResearch/hokmah)
[![MIT License](https://img.shields.io/badge/license-MIT-863bff)](LICENSE)

**One graph. Code, tests & impact. Zero rules.**

This action runs **AI-powered architectural impact analysis** on every pull request, backed by [Hokmah](https://hokmah.dev) — a hosted graph engine that maintains persistent architectural memory of your repository. The action posts a risk score, the affected files, and a summary as a PR comment, and exposes them as job outputs for downstream gating.

## Why this action

Traditional `lint`/`test` gates only see the diff. Hokmah reads the repository's **commit history, dependency graph, and idea graph** server-side and tells you which areas of the codebase a change actually touches — including non-obvious ripples that a diff-only review misses.

| Tier | Tool | Cost |
| --- | --- | --- |
| **FREE** | `hokmah_analyze` (this action's default) | Zero LLM tokens — pure graph traversal. |
| **PRO** | `hokmah_generate_tests`, `hokmah_generate_code` | BYOK pricing — see [hokmah.dev](https://hokmah.dev). Not used by this action. |

## Quick start

```yaml
# .github/workflows/hokmah.yml
name: Hokmah impact analysis
on:
  pull_request:
    branches: [main]

permissions:
  contents: read
  pull-requests: write   # required to comment on the PR

jobs:
  analyze:
    runs-on: ubuntu-latest
    steps:
      - uses: davidangularme/hokmah-action@v1
        id: hokmah
      - name: Fail the build on high-risk changes
        if: steps.hokmah.outputs.risk_score != '' && fromJSON(steps.hokmah.outputs.risk_score) >= 0.8
        run: |
          echo "::error::Hokmah flagged this PR as HIGH risk (${{ steps.hokmah.outputs.risk_score }})"
          exit 1
```

That's it. On every PR you will see a comment like:

> ## 🧠 Hokmah · Architectural Impact
> Hokmah · risk=0.62 · 12 file(s)
>
> _Powered by [hokmah.dev](https://hokmah.dev)_

## Prerequisite — connect the repo to Hokmah (one-time)

`hokmah_analyze` traverses an indexed graph; the repository must be **connected** before the first run. Two equivalent ways:

1. **VS Code / VSCodium extension** (recommended): install `CatalystAIResearch.hokmah` from the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=CatalystAIResearch.hokmah) or [Open VSX](https://open-vsx.org/extension/CatalystAIResearch/hokmah), then run **`Hokmah: Connect Project`**.
2. **Any MCP client** (Claude Code, Cursor, Windsurf …): call `hokmah_connect_project` against `https://mcp.hokmah.dev/mcp` with `{ "repo_url": "https://github.com/owner/name" }`.

The connection is FREE and only required once per repository.

## Inputs

| Input | Default | Description |
| --- | --- | --- |
| `hokmah_api_key` | `""` | PRO API key — not needed for the analyze tool. |
| `repo_url` | `${{ github.server_url }}/${{ github.repository }}` | GitHub repo URL to analyze. |
| `branch` | `${{ github.head_ref \|\| github.ref_name }}` | Branch to analyze. |
| `query` | `"impact analysis for this pull request"` | Natural-language description of the change. |
| `endpoint` | `https://mcp.hokmah.dev/mcp` | Hokmah MCP endpoint (Streamable HTTP). |
| `post_comment` | `true` | Set to `false` to skip posting a PR comment. |
| `timeout_ms` | `60000` | MCP request timeout in milliseconds. |
| `github_token` | `${{ github.token }}` | Token used to post the PR comment. |

## Outputs

| Output | Description |
| --- | --- |
| `risk_score` | Numeric risk score in `[0, 1]`, empty if the engine returned no score. |
| `affected_files` | JSON array of impacted file paths. |
| `summary` | One-line human-readable summary suitable for status checks. |

## Privacy

- The action is a **pure HTTP client** to the public Hokmah endpoint — zero dependencies, zero bundled code, no `dist/`.
- It does **not** read file contents from the runner. Only the repository URL and branch name leave the runner.
- The optional PRO API key is read from the action input and is not logged.

## Versioning

- Floating tag **`v1`** tracks the latest 1.x release — safest pin for most users.
- Exact tag **`v1.0.0`** pins to a single immutable release.

## Support

- Docs: [hokmah.dev/docs](https://hokmah.dev/docs)
- Issues: [github.com/davidangularme/hokmah-action/issues](https://github.com/davidangularme/hokmah-action/issues)
- Built by [Catalyst AI Research](https://hokmah.dev) · Haifa, Israel.
