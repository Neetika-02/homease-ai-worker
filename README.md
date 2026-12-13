# HomeEase — Autonomous AI Growth Worker Edition (Eko Evaluation)

An extension of **HomeEase** adding an **Autonomous AI Worker** for micro-entrepreneur **Ramesh Sharma (Ramesh Electricals)** to recover unfollowed enquiries, reactivate lapsed customers, and drive measurable **+25% month-on-month revenue growth (+Rs 4,000)**.

> **Isolation Note**: This copy in `E:\HomeEase` runs on **PORT 5001** with an isolated MongoDB database (`homeease_ai_worker`) and isolated local JSON fallback directory (`backend/data_ai_worker/`), leaving `D:\HomeEase` and its `homeease` database untouched.

---

## Key Capabilities Implemented

1. **Business Goal & Multi-Step Execution** (`backend/ai/workerOrchestrator.js`):
   - Scans enquiries and relationship history toward a **+25% (+Rs 4,000)** monthly revenue Goal (`Rs 16,000` baseline → `Rs 20,000` target).
   - Executes a 5-stage stateful pipeline (`scan_opportunities` → `build_context_and_trust` → `draft_and_policy_check` → `await_human_approval` → `dispatch_and_measure`).
2. **Context Engineering & Data Trust** (`backend/ai/contextEngine.js`):
   - Hybrid TF-IDF cosine retrieval over 2026 SOPs while down-ranking/isolating outdated 2024 legacy rate cards.
   - Blocks `CONFLICTING_RECORD`, `OUTDATED_PRICE_CLAIM`, `MISSING_PHONE`, `MISSING_LOCATION`, `DND_OPT_OUT`, `STALE_ENQUIRY`, and `COOLDOWN_ACTIVE` records before outreach.
   - Bounded context packets (`MAX_CONTEXT_CHARS = 1800`) with explicit truncation telemetry.
3. **Harness Engineering & Restart Recovery** (`backend/ai/harness.js`):
   - Tool registry with explicit permission tiers (`READ`, `INTERNAL_WRITE`, `EXTERNAL_WRITE`, `FINANCIAL_COMMITMENT`).
   - Hard policy gatekeeper (`<= 15%` max discount cap, DND block, human approval gate).
   - Durable checkpoints (`completedStepKeys`), `idempotencyKey` duplicate protection, bounded exponential-backoff retries on simulated `503` failures, and `recoverInterruptedRunsOnBoot()` on server startup.
4. **Inference Engineering & Grounding** (`backend/ai/inferenceRouter.js`):
   - Compares **Gemini 2.5 Flash (Cloud API)**, **Qwen 2.5 3B (Local Ollama SLM)**, and **Deterministic Grounded Policy Engine (Offline Fallback)**.
   - Mandatory `redactPiiForCloud()` before external LLM calls and `validateDraftGrounding()` to reject hallucinated prices or unverified warranty claims.
5. **Multi-Model Data Architecture** (`backend/ai/store.js`, `backend/models/*`):
   - Demonstrates all 6 patterns (Structured Transactions, Customer Feedback, Documents, Semantic Retrieval, Relationship Graph, Execution History) in one database (`homeease_ai_worker` / `data_ai_worker`).

---

## Setup & Running Locally

### 1. Backend (`PORT=5001`)
```bash
cd backend
npm install
# Configure .env if needed (already pre-configured for isolated `homeease_ai_worker` DB)
npm start
```
- Works seamlessly **with or without MongoDB** running (automatically falls back to `backend/data_ai_worker/` JSON store when MongoDB is offline).
- Optional: set `GEMINI_API_KEY` in `backend/.env` or run local Ollama (`http://127.0.0.1:11434`) to test live LLM routing; otherwise the deterministic grounded engine runs out of the box.

### 2. Frontend (`VITE_API_URL=http://localhost:5001/api`)
```bash
cd frontend
npm install
npm run dev
```
Open the app, go to **Login**, and click **"Demo Entrepreneur Sign-In (Ramesh Sharma — Electrician)"** (or sign in with `ramesh@homeease.demo` / `Password123!`).

### 3. Run Automated Tests
```bash
cd backend
npm test
```

---

## Supporting Documentation
The architecture diagram, captured execution traces, evaluation report, and learning note are provided in the accompanying Supporting Google Document.
