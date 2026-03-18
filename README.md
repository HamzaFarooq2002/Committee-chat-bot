# Committee Assistant (ROSCA Planner) - Portfolio Project

A mobile-first AI chat assistant that helps  banking users in emerging economies set up a committee (ROSCA) savings plan step by step.

This project focuses on practical financial guidance with a safe deterministic backend flow, plus optional AI phrasing for a friendlier chat experience.

## Why This Project

Many users understand committee savings informally, but need support with:
- how much each member pays monthly
- when payout happens
- how much they contribute before receiving their pot

This app turns that process into a simple guided conversation in English and Urdu.

## Core Highlights

- Mobile-first single-page chat interface
- Bilingual flow support (English + Urdu)
- Deterministic committee math and guided steps
- Natural language date input support (`today`, `March 19`, `19-03-2026`, etc.)
- Summary card with key committee details


## Tech Stack

- Frontend: React + Vite
- Backend: Node.js + Express


## Product Flow

1. Language selection
2. Total amount needed
3. Number of members/months
4. Monthly contribution calculation
5. Committee start date
6. Preferred payout month
7. Summary and confirmation (save/restart/adjust)





## Local Setup

```bash
cd server
npm install

cd ../client
npm install
```

Run backend:

```bash
cd server
npm run dev
```

Run frontend:

```bash
cd client
npm run dev
```

Open:

`http://localhost:5173`



## MVP Scope

- No login/auth
- No database
- No payment integration
- Single in-memory session behavior
- Focused on conversation + committee calculations

## Portfolio Value

This project demonstrates:
- product thinking for  financial UX
- safe AI integration with deterministic business rules
- multilingual UX implementation
- practical backend security guardrails
- end-to-end full-stack delivery from idea to runnable MVP
