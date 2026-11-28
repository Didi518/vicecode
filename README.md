# ViceCode

<div align="center">

![ViceCode](https://img.shields.io/badge/ViceCode-AI%20Powered%20Terminal%20Coding%20Assistant-7c3aed?style=for-the-badge&logo=terminal&logoColor=white)

[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Bun](https://img.shields.io/badge/Bun-000000?style=flat-square&logo=bun&logoColor=white)](https://bun.sh/)
[![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Hono](https://img.shields.io/badge/Hono-E36002?style=flat-square&logo=hono&logoColor=white)](https://hono.dev/)
[![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=flat-square&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Clerk](https://img.shields.io/badge/Clerk-6C47FF?style=flat-square&logo=clerk&logoColor=white)](https://clerk.com/)
[![Polar](https://img.shields.io/badge/Polar-1B1B1B?style=flat-square&logo=polar&logoColor=white)](https://polar.sh/)
[![Sentry](https://img.shields.io/badge/Sentry-362D59?style=flat-square&logo=sentry&logoColor=white)](https://sentry.io/)

**A multi-provider AI coding assistant built for the terminal.**

5 AI providers · 13 models · PLAN & BUILD modes · Local tool execution

</div>

---

## 🌟 Overview

ViceCode is a full-stack TypeScript coding assistant built with Bun, React 19 and OpenTUI. It lets developers explore codebases, discuss implementation strategies, edit files and run approved shell commands directly from an interactive terminal interface.

Designed from the outset to support multiple AI providers, ViceCode separates model selection and AI orchestration from the terminal UI and local tool execution. New providers can be integrated without rewriting the interface or the underlying tool contracts.

The API can run remotely while the CLI operates on the developer's local workspace. This makes ViceCode usable from different projects without running a separate backend for each one.

> **Project status:** ViceCode is a personal developer tool and portfolio project. Its hosted API is restricted to the owner's Clerk account, and Polar billing runs in sandbox mode. It is not a public commercial service.

## ✨ Key Features

- **Interactive TUI:** React-based terminal components, command palette, dialogs, toasts, loading indicators and streamed responses.
- **Multi-provider AI:** 13 selectable models across Anthropic, OpenAI, Google, Groq and OpenRouter, with provider-specific configuration.
- **Reasoning & tool visibility:** Follow model reasoning when available, inspect tool calls and their status, and view response metadata.
- **PLAN & BUILD:** Switch between read-only exploration and local implementation within a conversation.
- **Local coding tools:** Inspect directories, read and search files, create or edit code, and execute explicitly approved Bash commands.
- **Persistent sessions:** Create, retrieve and resume conversations stored in PostgreSQL.
- **Themes & clipboard:** Select terminal color themes and copy assistant responses as raw text/Markdown, excluding reasoning and tool results.
- **Authentication & billing:** Browser-based Clerk OAuth with PKCE, credit balance checks and token-based usage metering through Polar Sandbox.
- **External workspace support:** Launch ViceCode from another repository while preserving the current working directory.
- **Error handling & monitoring:** User-friendly provider errors, structured server logs and Sentry error reporting.

## 🏗️ Architecture

```mermaid
flowchart LR
    CLI["ViceCode CLI<br/>React 19 · OpenTUI · Bun"]
    LOCAL["Local workspace<br/>Files & shell"]
    API["ViceCode API<br/>Hono · Bun · Render"]
    AI["AI SDK<br/>Anthropic · OpenAI · Google · Groq · OpenRouter"]
    DB["Neon PostgreSQL<br/>Prisma"]
    AUTH["Clerk OAuth"]
    BILL["Polar Sandbox"]
    MON["Sentry"]

    CLI <-->|"Authenticated HTTP / streaming"| API
    CLI <-->|"Local tool execution"| LOCAL
    CLI <-->|"Browser login / PKCE"| AUTH
    API <-->|"Model requests / streamed results"| AI
    API <-->|"Session persistence"| DB
    API -->|"Token verification"| AUTH
    API <-->|"Credits / usage"| BILL
    API -->|"Error reporting"| MON
```

### Monorepo structure

ViceCode is the application name; the repository and internal `@nightcode/*` workspace identifiers retain their original names.

```text
nightcode/
├── packages/
│   ├── cli/           # React terminal UI, local tools and client API
│   ├── server/        # Hono API, AI orchestration, auth and billing
│   ├── database/      # Prisma schema and PostgreSQL client
│   └── shared/        # Shared schemas, tool contracts and model catalogue
├── nightcode.sh       # Bash launcher preserving the current directory
├── .env.example       # Client environment template
├── .env.server.example # Server environment template
├── bun.lock
└── package.json       # Workspace configuration and root scripts
```

| Package               | Responsibility                                                                                                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@nightcode/cli`      | OpenTUI components, React Router navigation, command palette, authentication flow, streaming chat and local tool execution.                           |
| `@nightcode/server`   | Hono routes, model resolution, mode-specific system prompts, AI SDK streams, session persistence, access control, usage metering and error reporting. |
| `@nightcode/database` | Prisma schema and generated client, using the PostgreSQL adapter.                                                                                     |
| `@nightcode/shared`   | Zod validation schemas, TypeScript types, tool contracts, supported model IDs and configured pricing.                                                 |

### How a request works

1. The CLI submits the selected model, execution mode, session and conversation messages to the authenticated API.
2. The server verifies access and the credit balance, validates the messages, resolves the provider and builds the mode-specific system prompt and tool definitions.
3. The Vercel AI SDK streams model output and tool calls back to the CLI.
4. Local tools run on the developer's machine, subject to the selected mode and applicable checks. Tool results are returned as conversation context for subsequent model requests.
5. Completed conversation history is persisted in PostgreSQL; reported token usage is processed by the credit metering logic.

The server orchestrates the model but does not directly run commands against the user's local filesystem.

### Technology stack

| Layer                | Technologies                                        |
| -------------------- | --------------------------------------------------- |
| Runtime & workspaces | Bun, TypeScript                                     |
| Terminal interface   | React 19, OpenTUI, React Router                     |
| API & validation     | Hono, Zod                                           |
| AI orchestration     | Vercel AI SDK 6 and provider adapters               |
| Database             | PostgreSQL (Neon), Prisma 7.8, `@prisma/adapter-pg` |
| Authentication       | Clerk OAuth, PKCE                                   |
| Credit metering      | Polar SDK (sandbox)                                 |
| Observability        | Structured logging, Sentry for Bun                  |
| Hosting              | Render Web Service                                  |

## 🧠 AI Providers & Supported Models

The shared catalogue drives both the model selector and server-side provider resolution. Model-specific options, including thinking and reasoning settings, are configured on the server.

**Default model:** `gemini-3.5-flash-lite`, selected for its observed balance of response speed, tool use, quality and free-tier availability in ViceCode's interactive workflows.

| Provider   | Model ID                              | Configured input / output (USD per 1M tokens) |
| ---------- | ------------------------------------- | --------------------------------------------: |
| Anthropic  | `claude-opus-4-6`                     |                                $5.00 / $25.00 |
| Anthropic  | `claude-sonnet-4-6`                   |                                $3.00 / $15.00 |
| Anthropic  | `claude-haiku-4-5`                    |                                 $1.00 / $5.00 |
| OpenAI     | `gpt-5.4`                             |                                $2.50 / $15.00 |
| OpenAI     | `gpt-5.4-mini`                        |                                 $0.75 / $4.50 |
| OpenAI     | `gpt-5.4-nano`                        |                                 $0.20 / $1.25 |
| Google     | `gemini-3.1-flash-lite`               |                                       $0 / $0 |
| Google     | `gemini-3.5-flash-lite` **(default)** |                                       $0 / $0 |
| Google     | `gemini-3.8-flash`                    |                                       $0 / $0 |
| Groq       | `openai/gpt-oss-120b`                 |                                       $0 / $0 |
| Groq       | `openai/gpt-oss-20b`                  |                                       $0 / $0 |
| OpenRouter | `recursive/flint-v1.0:free`           |                                       $0 / $0 |
| OpenRouter | `google/gemma-4-31b-it:free`          |                                       $0 / $0 |

These values are ViceCode's configured metering rates, not a live provider price list. Zero-priced entries are intended for free-tier use; availability, limits and actual provider charges depend on the API account and service terms. A configured model is not necessarily available or equally capable of every agentic task.

## 🛠️ Execution Modes & Local Tools

### PLAN vs. BUILD

|                                  | PLAN | BUILD                           |
| -------------------------------- | ---- | ------------------------------- |
| Inspect and search files         | Yes  | Yes                             |
| Analyse code and propose changes | Yes  | Yes                             |
| Create or edit files             | No   | Yes                             |
| Execute Bash commands            | No   | Yes, with explicit confirmation |

PLAN is the default mode. The server exposes mode-specific tool contracts, and the CLI independently enforces the active mode when executing local tools. BUILD enables file changes; it does not automatically grant permission to execute shell commands.

### Tool reference

| Tool            | Purpose                                                                                      | Mode         |
| --------------- | -------------------------------------------------------------------------------------------- | ------------ |
| `listDirectory` | Lists immediate directory entries, omitting hidden and protected paths.                      | PLAN / BUILD |
| `readFile`      | Reads text files; returned content is limited to 10,000 characters.                          | PLAN / BUILD |
| `glob`          | Finds files using glob patterns, with a result limit.                                        | PLAN / BUILD |
| `grep`          | Searches eligible files with regular expressions using system grep.                          | PLAN / BUILD |
| `writeFile`     | Creates or overwrites a file after path validation.                                          | BUILD        |
| `editFile`      | Replaces a string only if the expected match occurs exactly once.                            | BUILD        |
| `bash`          | Runs a user-approved shell command with an environment allowlist, timeout and output limits. | BUILD        |

### Security & permissions

- File tools resolve paths relative to the current working directory and reject paths outside it, protected names and symbolic links in the resolved path.
- Protected paths include `.git`, `node_modules`, `.env`, `.env.*`, `.ssh`, `.aws`, `.npmrc`, `.netrc` and common private-key filenames and extensions.
- Search operations filter eligible paths before returning matches; glob scanning does not follow symbolic links.
- Bash commands require explicit user approval. The confirmation dialog supports approval or dismissal, and a denied command is not executed.
- The API authenticates protected requests with Clerk and restricts production access using `ALLOWED_USER_ID`.
- Client and server environment configuration is kept separate. Provider keys belong on the server, not in the distributed CLI configuration.

> **Security boundary:** These checks are application-level safeguards, not an operating-system sandbox. An approved Bash command runs with the local user's permissions and can access resources outside the workspace. Review commands before approving them. File edits in BUILD can change or overwrite project files. Use version control and work with trusted repositories.
>
> Conversation messages and relevant tool results are transmitted to the API and selected AI provider, and session history is stored remotely. Avoid submitting secrets or confidential source code to providers whose data-handling terms are unsuitable for your project.

## ⌨️ Terminal Commands

Type `/` in the prompt to open the command palette. Command names are listed as implemented, including the French commands used by the current UI.

| Command        | Action                                 |
| -------------- | -------------------------------------- |
| `/nouveau`     | Start a new conversation.              |
| `/agents`      | Switch between PLAN and BUILD.         |
| `/models`      | Select an AI model.                    |
| `/sessions`    | Browse and resume saved sessions.      |
| `/theme`       | Change the terminal theme.             |
| `/connexion`   | Sign in through the browser.           |
| `/deconnexion` | Sign out locally.                      |
| `/upgrade`     | Open the sandbox credit purchase flow. |
| `/usage`       | Open the billing portal.               |
| `/quitter`     | Exit ViceCode.                         |

Completed assistant messages include a **Copy** action. On Windows, the application uses the native PowerShell clipboard command; other platforms use the terminal's OSC 52 clipboard support, where available.

## 🔐 Authentication, Sessions, Billing & Monitoring

**Authentication:** Clerk handles browser-based OAuth authorization with PKCE. The API callback redirects to a temporary local listener, and the CLI verifies the OAuth state before exchanging the authorization code for a token. The server verifies OAuth tokens on protected requests.

**Sessions:** Prisma stores conversation history as JSON in a PostgreSQL `Session` model, associated with the authenticated user. Previously saved conversations can be restored from the CLI. Start a new session when switching projects to avoid carrying unrelated context into model requests.

**Credits:** Polar manages credit balances, checkout, customer portal access and usage events. The server checks for a positive credit balance before generation and meters reported token usage using the shared pricing catalogue. Zero-cost entries do not generate positive usage charges, but the credit balance gate still applies. Polar is configured for sandbox usage; real-payment and paid-model billing have not been fully validated in the current hosted setup.

**Monitoring:** The server uses contextual logs and Sentry for error reporting. Provider failures are mapped to readable messages, including insufficient credits, oversized requests (413), rate limits (429) and temporary provider errors. Sentry performance tracing is not enabled in the current configuration.

## 🚀 Getting Started

### Prerequisites

- Git and [Bun](https://bun.sh/) — version **1.3.14** is the tested runtime.
- A compatible interactive terminal. PowerShell or Windows Terminal is recommended on Windows.
- Bash and GNU grep for the corresponding local tools. On Windows, install Git for Windows; ViceCode searches the PATH and common Git installation directories.
- For a self-hosted API: a PostgreSQL database, a Clerk application with a public OAuth client, a Polar sandbox configuration and API credentials for the models you intend to use. Sentry is optional.

### 1. Clone and install

```bash
git clone https://github.com/Didi518/vicecode.git
cd vicecode
bun install --frozen-lockfile
```

### 2. Configure the environment

Create `.env` and `.env.server` at the repository root using the corresponding example files.

```bash
# Bash / Linux / macOS / Git Bash
cp .env.example .env
cp .env.server.example .env.server
```

```powershell
# PowerShell
Copy-Item .env.example .env
Copy-Item .env.server.example .env.server
```

**Client — `.env`:**

```dotenv
API_URL=http://localhost:3000
CLERK_FRONTEND_API=
CLERK_OAUTH_CLIENT_ID=
```

Use the API URL and matching Clerk OAuth configuration for the instance you intend to connect to. The hosted personal instance is not open to other users; self-hosting requires your own configuration.

**Server — `.env.server`:**

| Variable                       | Purpose                                                |
| ------------------------------ | ------------------------------------------------------ |
| `DATABASE_URL`                 | PostgreSQL connection string.                          |
| `CLERK_SECRET_KEY`             | Clerk backend secret key.                              |
| `CLERK_PUBLISHABLE_KEY`        | Clerk publishable key.                                 |
| `ANTHROPIC_API_KEY`            | Anthropic API credentials.                             |
| `OPENAI_API_KEY`               | OpenAI API credentials.                                |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Google Gemini API credentials.                         |
| `GROQ_API_KEY`                 | Groq API credentials.                                  |
| `OPENROUTER_API_KEY`           | OpenRouter API credentials.                            |
| `POLAR_ACCESS_TOKEN`           | Polar sandbox organization access token.               |
| `POLAR_PRODUCT_ID`             | Credit purchase product ID.                            |
| `POLAR_CREDITS_METER_ID`       | Credit balance meter ID.                               |
| `POLAR_SERVER`                 | Use `sandbox` for the current setup.                   |
| `SENTRY_DSN`                   | Optional Sentry error reporting DSN.                   |
| `ALLOWED_USER_ID`              | Allowed Clerk user ID; required for production access. |

Only configure provider keys for services you intend to use. Keep credentials private and never commit real environment files. Use a Clerk public OAuth client with PKCE, the `openid profile email` scopes, and a registered callback such as `http://localhost:3000/auth/callback`.

Configure the Polar sandbox product and credit meter to match the server's credit logic. Its usage event is named `nightcode_usage`, with the number of credits in the `credits` metadata field. A sandbox balance is needed to exercise the chat route even when selecting a zero-priced model.

### 3. Generate the database client

After setting `DATABASE_URL`, run:

```bash
bun run --cwd packages/database db:generate
```

This invokes the installed Prisma 7 CLI with `bunx --no-install prisma generate`. Client generation does not create database tables. For a fresh, empty development database, initialize the schema from the database workspace:

```bash
cd packages/database
bunx --no-install prisma db push
cd ../..
```

Do not use schema synchronization blindly against an existing production database. The hosted ViceCode database is already initialized.

### 4. Run locally

From the repository root, use two terminals:

```bash
# Terminal 1 — API with hot reload and Sentry preload
bun run dev:server
```

```bash
# Terminal 2 — CLI with watch mode
bun run dev:cli
```

Use `/connexion` to sign in, then create a session and select a model. If the credit balance is empty, use `/upgrade` with the configured Polar sandbox.

For a hosted API, set `API_URL` in the client `.env` to that server's URL and use the matching OAuth configuration. Only the CLI needs to run locally; `dev:server` is not required.

## 🏃 Launching ViceCode from Another Project

ViceCode operates on the directory from which it is launched. The launcher must preserve that working directory, rather than changing into ViceCode's own repository.

Assuming ViceCode and the target project are sibling directories:

### PowerShell (recommended on Windows)

```powershell
cd ../my-project
bun --env-file="../nightcode/.env" "../nightcode/packages/cli/src/index.tsx"
```

### Bash launcher

```bash
cd ../my-project
bash ../nightcode/nightcode.sh
```

For other layouts, replace the relative paths with the absolute path to the ViceCode installation. The `.sh` launcher resolves its own directory, loads the client environment and invokes the CLI without changing the caller's working directory.

### External Git Bash on Windows

The default standalone Git Bash terminal may not forward interactive keyboard events correctly to the TUI. A tested workaround is:

```bash
winpty bash ../nightcode/nightcode.sh
```

Maximize the terminal before starting, as resizing may not update the TUI dimensions correctly. The VS Code integrated Git Bash terminal also worked in testing, with a minor cursor rendering issue. PowerShell remains the recommended Windows environment.

## 📦 Deploying the API on Render

The API is deployed as a Render Web Service. The CLI is not hosted; it continues to execute on the developer's machine.

| Setting        | Value                                   |
| -------------- | --------------------------------------- |
| Service type   | Web Service                             |
| Runtime        | Node (with Bun)                         |
| Branch         | `main`                                  |
| Root directory | Repository root (leave the field empty) |
| Instance type  | Free (current personal deployment)      |
| Bun version    | `1.3.14`                                |
| Health check   | `/health`                               |

**Build command:**

```bash
NODE_ENV=development bun install --frozen-lockfile && bun run --cwd packages/database db:generate
```

The development environment override applies only to dependency installation, ensuring the local Prisma CLI is available. The explicit generation step prevents accidental use of a newer, incompatible Prisma CLI.

**Start command:**

```bash
bun run start:server
```

The root start script executes the TypeScript entry point with the Sentry preload, without development hot reload. The server binds to `0.0.0.0` and uses Render's injected `PORT`.

Add the server environment variables in Render, together with `BUN_VERSION=1.3.14`, `NODE_ENV=production` and the authorized `ALLOWED_USER_ID`. Do not upload `.env.server` as a public file. Production requests to protected routes are denied if the allowed user is missing or does not match the authenticated account.

Register `https://<your-api-host>/auth/callback` as a Clerk OAuth redirect URI, and update the CLI's `API_URL` accordingly. The existing personal deployment uses `https://nightcode-api.onrender.com`; its health endpoint is public, but authenticated functionality is restricted.

Successful builds on the connected `main` branch trigger automatic deployment. The health endpoint returns `{"status":"ok"}` and checks basic HTTP availability, not end-to-end provider or database health.

## ✅ Verification & Known Limitations

TypeScript checks can be run from the root:

```bash
bunx tsc --noEmit -p packages/server/tsconfig.json
bunx tsc --noEmit -p packages/cli/tsconfig.json
```

The current release has been manually exercised on Windows with the remote API: OAuth sign-in, session creation and restoration, streaming, reasoning, local PLAN tools, PLAN-to-BUILD switching, file creation, Bash confirmation and response copying. Automated unit and integration test coverage remains an area for future work.

- **Model availability and latency:** Free-tier providers may throttle requests, reject oversized contexts, or become temporarily unavailable. Agentic workflows can make several API requests per user prompt. Long sessions may accumulate substantial context; a fresh session or a narrower task can help. Not every listed model has been fully validated in BUILD mode, and Gemma's live test was deferred due to rate limiting.
- **Hosting:** The free Render service may sleep when idle, causing a cold-start delay. Observed response times vary substantially by provider and model.
- **Terminal compatibility:** Clipboard support and terminal rendering vary by platform. Linux and macOS launchers are intended to work with Bun and Bash but were not validated in the current Windows-based test cycle.
- **Security and data handling:** Local tool restrictions are not a full sandbox; use trusted workspaces and review shell commands. Provider data policies apply to transmitted conversation context.
- **Billing and access:** Polar is in sandbox mode, and the deployed API is reserved for personal use. This project is not advertised as a production-ready public SaaS.

---

Built as a personal exploration of terminal interfaces, agentic workflows and extensible AI infrastructure.
