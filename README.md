# tADnar Long Ad Generator (Frontend)

Single-page React app for the FastAPI Long Ad Generator backend.

## Setup

```bash
npm install
npm run dev
```

## Environment

Create `.env` with:
```
VITE_API_BASE_URL=http://localhost:8000
VITE_ADMIN_API_KEY=
```

## Flow
1) Enter business/website + choose duration
2) App resolves company info via `/v2/resolve`
3) Creates a project, generates segments, renders final video
4) Preview segments, refine any segment, or re-render with assets

## Notes
- 16:9 only.
- Address shows only when backend returns a verified address.
