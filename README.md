# ScouTor

An FRC scouting system for collecting, analyzing, and acting on match data during FIRST Robotics Competition events.

**Stack:** React + Vite (frontend) · Python FastAPI (backend) · Docker

---

## Project Structure

```
scouTor/
├── frontend/          # React + Vite app
├── backend/           # Python FastAPI app
├── docker-compose.yml
├── docker-compose.prod.yml
└── .env.example
```

## Quickstart (Docker)

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- API docs: http://localhost:8000/docs

## Development

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Backend
```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## Environment Variables

See `.env.example` for all required variables.

## FRC Context

ScouTor is designed for event-local deployment. A single laptop or Raspberry Pi can run the full stack and serve scouts on phones and tablets over a local WiFi hotspot — no internet required during competition.
