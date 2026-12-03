# Disclosures

This document lists external models, libraries, templates, AI tools, and team contributions used to build **BriefReady**, in accordance with event submission rules.

---

## Models & External Model Providers

- **Provider-Agnostic OpenAI-Compatible API (`POST /api/analyze`)**:
  - BriefReady does not hard-code a model or vendor. It connects server-side via `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL`.
  - Compatible with local **Ollama** (e.g. `qwen2.5:7b-instruct`) and hosted OpenAI-compatible endpoints (such as **Groq** or **Google Gemini**).

## External Services & Hosting

- **Vercel** (optional hosting target for the Next.js deployment).
- No database, authentication service, vector store, or third-party integrations are used.

## Libraries & Frameworks

| Package | Purpose | License |
| :--- | :--- | :--- |
| `next` (`16.5.0`) | App Router framework and server route handlers | MIT |
| `react` / `react-dom` (`19.3.1`) | UI rendering | MIT |
| `typescript` (`^5`) | Strict static typing | Apache-2.0 |
| `tailwindcss` / `@tailwindcss/postcss` (`4.3.3`) | Utility-first styling | MIT |
| `zod` | Runtime validation for API inputs, LLM output, and localStorage state | MIT |
| `lucide-react` | Accessible status and UI icons | ISC |
| `@radix-ui/react-dialog`, `@radix-ui/react-slot` | Accessible dialog and button primitives (`shadcn/ui` pattern) | MIT |
| `class-variance-authority`, `clsx`, `tailwind-merge` | Component variant styling utilities | Apache-2.0 / MIT |
| `vitest`, `@vitejs/plugin-react` | Unit testing | MIT |
| `@playwright/test` | End-to-end browser testing | Apache-2.0 |
| `tsx` | Running the TypeScript 12-sample evaluation script | MIT |

## Templates & Design Assets

- **Sahara Warm Minimalism Design & Screen Reference (`stitch_briefready_project_brief_reviewer/`)**: Pre-existing static HTML/CSS screen mockups and `sahara/DESIGN.md` used as the visual design reference for color tokens, typography (`EB Garamond` and `Manrope`), and layout structure.
- **`create-next-app` (`app-tw` template)**: Standard Next.js starter scaffold used at project initialization.

## AI Tools Used

- **Google Antigravity**: Used as an AI coding assistant during development to plan phases, scaffold components, implement verification/pipeline logic, write tests, and draft documentation under human direction and phase-by-phase review.

## Team Contributions

*(To be completed by team members before final submission.)*

| Team Member | Role | Specific Contributions |
| :--- | :--- | :--- |
| _Name 1_ | _Role_ | _Contributions_ |
| _Name 2_ | _Role_ | _Contributions_ |
