# BriefReady

**BriefReady** turns a pasted client project request (from email, Slack, or chat notes) into an editable draft brief—without inventing assumptions. It separates **Confirmed** requirements (backed by code-verified quotes) from **Unclear** wording and **Missing** decisions, and generates a prioritized list of questions to confirm with the client before work begins.

---

## Key Capabilities

- **4-Step Persistent Workflow (`/`, `/review`, `/brief`, `/questions`)**: Shared draft state saved in browser `localStorage`, supporting page refresh, browser back/forward navigation, overwrite confirmation before replacing edits, and **Clear all**.
- **Quote-Verified Review**: Every `Confirmed` and `Unclear` point from the model must match a real substring in the original request (computed in code after normalizing whitespace, casing, and smart quotes). Unverified quotes are discarded and counted.
- **Whole-Word Vague Wording Detection**: Editable lexicon ([`src/lib/vague-words.ts`](src/lib/vague-words.ts)) flags terms like `modern`, `simple`, `ASAP`, `quickly`, `soon`, `nice`, and `etc`. Modifier-only phrases (e.g. `"a simple contact form"`) keep the clear requirement `Confirmed` while adding a separate `Unclear` point for `"simple"`, whereas meaning-dependent phrases (`"launch ASAP"`) are downgraded to `Unclear`.
- **Fixed 11-Category Coverage**: Code checks `project_goal`, `deliverables`, `pages`, `features`, `content_and_provider`, `design_preferences`, `constraints`, `budget`, `deadline`, `responsibilities`, and `definition_of_done` and marks uncovered categories as `Missing`.
- **Confirmed-Only Brief & Provenance Labels**: Unresolved fields default to `"To be confirmed"`. User edits, manual additions, conflict choices, and client replies are explicitly labeled (`Edited by you`, `Added by you`, `Chosen by you, confirm with client`, `Client clarification`) and never masquerade as original client quotes.
- **Three Improvements**:
  1. **Click to trace**: Selecting a point or conflict quote highlights and scrolls to its verified span in the Original Request.
  2. **Answer and update**: Recording a client's reply to a question updates the Brief as `Client clarification`.
  3. **Conflict detection**: Displays `Possible conflict` when two verified statements clash, keeping unresolved fields `"To be confirmed"` and keeping a client question open until clarified.
- **Manual Mode Fallback**: If the model endpoint is unconfigured, times out, rate-limits, or fails Zod validation twice, BriefReady preserves the user's text, runs deterministic vague-word and missing-category checks, and lets the user fill in points manually.

---

## Architecture

```mermaid
flowchart LR
  UI["Browser UI (/, /review, /brief, /questions)"] -->|"POST /api/analyze (<= 5,000 chars)"| RL["IP Rate Limiter + Zod Input Check"]
  RL -->|"Valid request"| LLM["OpenAI-Compatible LLM (/chat/completions, temp 0.1, JSON)"]
  LLM -->|"Retry once on invalid JSON/Zod"| PIPE["Deterministic Code Pipeline"]
  RL -.->|"Unconfigured / Timeout / 429 / Invalid x2"| MANUAL["Manual Mode Fallback"]
  MANUAL --> PIPE
  PIPE --> QV["1. Quote Verifier (exact character offsets, discard unverified)"]
  QV --> VW["2. Whole-Word Vague Word Rules (split modifier vs downgrade)"]
  VW --> MC["3. Fixed 11-Category Missing Checker"]
  MC --> BG["4. Confirmed-Only Brief, Checklist & Priority Questions"]
  BG -->|"Verified State JSON"| UI
  UI <-->|"Sync"| LS["Browser localStorage"]
```

---

## Main Technical Decisions (Plain Language)

1. **Code Owns Truth, Not the Model**: LLMs frequently guess missing details or misreport character offsets. In BriefReady, the model only proposes candidate points and quotes. TypeScript verification code checks every quote against the original string, computes `[startIndex, endIndex]` offsets, flags vague words from a single editable file, and fills missing categories deterministically.
2. **Strict Schema Contracts with Zod**: All API input, raw LLM JSON, and persisted `localStorage` state are validated with Zod (`src/lib/schemas.ts`), including refinement rules that prevent `Missing` points from carrying values/quotes and prevent user-edited points from carrying original client quotes.
3. **Server-Only Model Proxy**: `/api/analyze` reads `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL` from server environment variables so API keys never reach the browser and any OpenAI-compatible provider (Ollama, Groq, Gemini) works without code changes.
4. **No Database / Zero Request Logging**: Drafts live only in the user's browser `localStorage`, and the server never logs pasted request text. Pasted text and model output are rendered strictly as React text nodes (never raw HTML).
5. **Webpack Build Configuration on Tailwind v4**: `package.json` uses `next build --webpack` with `@tailwindcss/postcss` so production builds compile consistently across both Windows developer environments and Linux CI/Vercel runners.

---

## Local Setup

### Prerequisites
- Node.js 20+ and npm

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

Edit `.env.local`:
```env
LLM_BASE_URL=http://localhost:11434/v1
LLM_API_KEY=ollama
LLM_MODEL=qwen2.5:7b-instruct
```

| Variable | Description |
| :--- | :--- |
| `LLM_BASE_URL` | Base URL of an OpenAI-compatible `/chat/completions` provider (e.g. `http://localhost:11434/v1`, `https://api.groq.com/openai/v1`, `https://generativelanguage.googleapis.com/v1beta/openai`). |
| `LLM_API_KEY` | Provider API key. For local Ollama, any non-empty placeholder such as `ollama` works. |
| `LLM_MODEL` | Model name supported by your configured provider. |

### 3. Running Locally with Ollama
1. Install [Ollama](https://ollama.com) and pull an instruction-following model:
   ```bash
   ollama pull qwen2.5:7b-instruct
   ```
2. Ensure Ollama is running (`http://localhost:11434`).
3. Start BriefReady:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

---

## Testing & Model Evaluation

- **Typecheck & Lint**:
  ```bash
  npm run typecheck
  npm run lint
  ```
- **Unit Tests (Vitest)**:
  ```bash
  npm test
  ```
  Covers Zod schema invariants, quote normalization and discarding, vague-word split vs. downgrade behavior, missing category checks, conflict handling, export formatters, and `/api/analyze` retry/rate-limit/manual fallback behavior.
- **End-to-End Tests (Playwright, mocked model)**:
  ```bash
  npm run build
  npm run test:e2e
  ```
- **12-Sample Real-Model Evaluation Script**:
  Runs the 12 test cases in `scripts/samples.json` (very vague, detailed, contradictory, non-project, instruction-injection, and formatting edge cases) against the configured real LLM and reports **missed**, **invented**, and **rejected** points:
  ```bash
  npm run eval:samples
  ```

---

## Deployment on Vercel

1. Push this repository to GitHub (`.env*` is gitignored; `.env.example` is committed).
2. Import the repository into [Vercel](https://vercel.com) with the project root set to `.`.
3. Add `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL` under **Project Settings → Environment Variables**.
4. Deploy. Even if environment variables are temporarily absent, `/api/analyze` gracefully falls back to Manual Mode rather than crashing.

---

## Rate Limiting & Serverless Constraints

`POST /api/analyze` includes a sliding-window IP rate limiter (`src/lib/rate-limit.ts`, `15` requests per `60` seconds per IP). Because this app uses no database or external store, the rate-limit map lives in Node.js process memory:
- On a single warm server instance, excessive bursts from the same IP receive `429 Too Many Requests` with a `Retry-After` header.
- **Serverless limit**: On Vercel or other multi-instance serverless platforms, in-memory counters are scoped per warm instance and are not shared across cold starts or geographic regions. Production multi-region enforcement would require a shared store (such as Redis / Upstash).

---

## Known Limitations

- **Single-language & English-centric vague lexicon**: `VAGUE_TERMS` (`src/lib/vague-words.ts`) currently targets English vague words.
- **No server-side persistence**: Drafts are stored in browser `localStorage` only; clearing browser data or switching devices does not carry drafts over.
- **In-memory rate limiting**: Per-instance only on serverless hosting (see above).
- **Small local models**: Smaller open-source models may miss subtle implicit details or emit non-verbatim paraphrases, which the quote verifier intentionally discards rather than trusting.

## Roadmap

- Add configurable multi-language vague-word packs.
- Support optional JSON export/import of a saved draft file so freelancers can share or archive briefs across devices without needing an account.
- Add shared edge/KV rate limiting for production multi-instance deployments.
- Expand evaluation benchmarks across additional open-weight and hosted models.
