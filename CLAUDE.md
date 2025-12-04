# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Video Remix AI is an AI-powered video editing tool for content creators. It features intelligent clip detection, automated video mixing, and AI-generated effects (filters, subtitles, voiceovers).

## Architecture

The project is a microservices architecture with four main services:

- **frontend/** - React 18 + TypeScript + Vite (port 5173)
- **backend/** - Node.js + Express + TypeScript API gateway (port 3000)
- **video-processor/** - Python + FastAPI video processing with Celery workers (port 8001)
- **ai-service/** - Python + FastAPI AI service gateway (port 8002)

Data stores: MongoDB (primary), Redis (cache + task queue)

## Development Commands

### Frontend (frontend/)
```bash
npm run dev          # Start dev server
npm run build        # Build (runs tsc first)
npm run lint         # ESLint
npm run lint:fix     # ESLint with auto-fix
npm run format       # Prettier
npm run type-check   # TypeScript check only
```

### Backend (backend/)
```bash
npm run dev          # Start dev server (tsx watch)
npm run build        # Build TypeScript
npm run start        # Run production build
npm run seed         # Initialize database with default users
npm run test         # Jest tests
npm run test:watch   # Jest watch mode
npm run test:coverage
npm run lint
npm run lint:fix
npm run format
npm run type-check
```

### Python Services (video-processor/, ai-service/)
```bash
python main.py                              # Start service
celery -A tasks worker --loglevel=info      # Start Celery worker (video-processor only)
pytest                                       # Run tests
```

### E2E Tests (root)
```bash
npx playwright test                          # Run Playwright tests
npx playwright test tests/auth.spec.ts       # Run single test file
```

### Infrastructure
```bash
docker-compose up -d mongodb redis           # Start databases
docker-compose up -d                         # Start all services
docker-compose logs -f                       # View logs
```

## Key Patterns

### Frontend
- State management: Zustand stores in `frontend/src/stores/`
- API calls: React Query with services in `frontend/src/services/`
- Real-time updates: Socket.IO via `useSocket` hook
- UI components: TailwindCSS + Radix UI primitives

### Backend
- Route → Controller → Service pattern
- AI services implement `IAIService` interface (`backend/src/services/ai/ai-service.interface.ts`)
- AI provider factory in `backend/src/services/ai/ai-factory.service.ts`
- WebSocket events via Socket.IO (`backend/src/services/socket.service.ts`)
- Video processing via FFmpeg (`backend/src/services/ffmpeg.service.ts`)

### Authentication
- JWT-based auth with tokens stored in localStorage
- Default test accounts after running `npm run seed`:
  - Admin: `admin@videoremix.ai` / `admin123`
  - User: `test@example.com` / `test123`

## Code Style

- TypeScript strict mode
- ESLint + Prettier for JS/TS
- Black + isort for Python
- Conventional Commits for git messages
