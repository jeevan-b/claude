# 📚 Study Buddy

A responsive web app that helps kids study. Upload photos of study material (book pages, notes, worksheets) — the app reads them, extracts the text, and builds a study context. From there kids can:

1. **📝 Take quizzes** generated from the uploaded content (multiple choice, true/false, short answer — with difficulty levels and friendly explanations) to prepare for tests.
2. **💬 Ask doubts** in a chat with a patient AI tutor. Answers are grounded in the uploaded material but can go beyond it when helpful.

## Tech Stack

| Layer    | Technology |
|----------|------------|
| Frontend | React 18 + Vite, plain CSS (fully responsive) |
| Backend  | Python 3.11+, FastAPI |
| AI       | Anthropic Claude (Opus 4.8) — vision for reading pages, structured outputs for quizzes |
| Storage  | SQLite (created automatically at `backend/data/study.db`) |

## Setup

### 1. Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # optional but recommended
pip install -r requirements.txt

export ANTHROPIC_API_KEY=sk-ant-...   # get one at https://platform.claude.com
uvicorn main:app --reload --port 8000
```

### 2. Frontend (development)

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 — API calls are proxied to the backend on port 8000.

### Production (single server)

```bash
cd frontend && npm run build      # creates frontend/dist
cd ../backend && uvicorn main:app --port 8000
```

The backend serves the built frontend at http://localhost:8000 when `frontend/dist` exists.

## How It Works

- **Upload** → up to 20 photos per material are sent to Claude with vision, which transcribes the content faithfully (headings, formulas, tables, diagrams), writes a summary, and suggests a title/subject. Everything is stored in SQLite as the material's "context".
- **Quiz** → Claude generates questions from the extracted text only, using a strict JSON schema (structured outputs), so quizzes are always well-formed. Multiple choice and true/false are auto-graded; short answers use honest self-checking. Past quizzes are saved for retakes.
- **Ask a Doubt** → a per-material chat with conversation history. The tutor's system prompt embeds the material (with prompt caching to keep costs down) and explicitly allows going beyond the material with accurate, age-appropriate explanations.

## API Overview

| Method | Path | Purpose |
|--------|------|---------|
| POST   | `/api/materials` | Upload images, extract text |
| GET    | `/api/materials` | List materials |
| GET    | `/api/materials/{id}` | Material detail |
| DELETE | `/api/materials/{id}` | Delete material (+ quizzes/chats) |
| POST   | `/api/materials/{id}/quiz` | Generate a quiz |
| GET    | `/api/materials/{id}/quizzes` | Past quizzes |
| GET/POST/DELETE | `/api/materials/{id}/chat` | Chat history / ask / clear |
