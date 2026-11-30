# Praxis

**Turn company documentation into interactive learning experiences that help employees understand, retain, and apply what they read.**

Built on **Atlassian Forge** for **Codegeist 2026**, Praxis transforms static Confluence pages, SOPs, and onboarding playbooks into structured, playable simulations—giving teams verified **Understanding Scores** rather than passive page-view metrics.

---

## Core Concept

Teams write critical procedures in Confluence, yet employees often skim pages and struggle when applying that knowledge in real work. Praxis bridges the gap between documentation and execution:

1. **Confluence Ingestion:** Extracts structured content from any Confluence page or SOP.
2. **AI Course Generation:** Converts documentation into a validated `Course → Levels → Cards` learning schema (explanations, quizzes, drag-and-drop sequences, and branching workplace scenarios).
3. **Interactive Player:** Embeds directly inside Confluence via Forge Custom UI so employees learn by making real decisions.
4. **Understanding Score & Competency Tracking:** Evaluates actual comprehension—accounting for accuracy, hints, and retries—and stores per-competency mastery records in Forge Storage.
5. **Contextual Readiness (Rovo & Jira):** Surfaces targeted refreshers and readiness signals right where work happens.

---

## Architecture

Praxis separates its core learning engine from Atlassian platform integrations so the learning logic stays portable, testable, and schema-validated:

- **`packages/learning-engine`** — Pure TypeScript discriminated-union schema (Zod), course validation, deterministic scoring, and remediation rules (zero Atlassian dependencies).
- **`src/` (Forge Backend)** — Confluence REST API content extraction, Forge Storage persistence, and Rovo Agent/Action handlers.
- **`static/` (Forge Custom UI)** — React interactive quest player and understanding dashboard.

---

## Tech Stack

- **Platform:** Atlassian Forge (Custom UI, Forge Storage, Rovo)
- **Language:** TypeScript, React
- **Validation:** Zod
