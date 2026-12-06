<div align="center">

<img src="frontend/public/art/Kiki.png" alt="Kiki the otter" width="120" />

# Func Island

**A budget tracker where your money is an island.**

Made for Malaysian uni students who are tired of spreadsheets.

[![Live demo](https://img.shields.io/badge/demo-func--island.onrender.com-2ea44f?style=flat-square)](https://func-island.onrender.com)
![Java](https://img.shields.io/badge/backend-pure%20Java-orange?style=flat-square&logo=openjdk&logoColor=white)
![React](https://img.shields.io/badge/frontend-React%20%2B%20Vite-61dafb?style=flat-square&logo=react&logoColor=white)
![AI](https://img.shields.io/badge/AI-ILMU-8a5cf6?style=flat-square)

[**Try it**](https://func-island.onrender.com) · [Features](#features) · [Run locally](#run-locally) · [How it works](#how-it-works) · [Docs (PDF)](docs/Func%20Island%20-%20Project%20Documentation.pdf)

<img src="frontend/public/art/island.png" alt="The island" width="640" />

</div>

---

Most budget apps show you a table of numbers and hope you feel something. We wanted the opposite. In Func Island every expense changes a little world: buildings grow when you spend, smoke comes out when you blow a budget, ships sail in when your allowance lands, and the sky turns stormy when you're heading for a broke month.

You can also just tell Kiki, the otter, *"nasi lemak RM6.50 and grab RM9"* and both get recorded. No forms.

Built by **Team Uptown Func** for the FOP Hackathon.

## Reading the island

| You see | It means |
|---|---|
| 🏗️ Buildings (Hawker Street, Bus Terminal, Bazaar Mall...) | Spending categories. Taller = more spent |
| 🟢 🟠 🔴 dot, 💨 smoke | Budget status. Orange near the limit, red + smoke when over |
| ⛵ Ships | Income: allowance, PTPTN, part-time... bigger ship, bigger amount |
| 🗼 Lighthouse | How far along your savings goals are |
| ⚓ Boats at the pier | Your subscriptions, with their logos |
| ☀️ ⛅ 🌧️ ⛈️ Weather | Where this month is heading, based on projected spending vs income |
| 🌙 Night sky | It's actually night where you are |

## Features

- **🐱 Kiki chat**: type like you'd text a friend. Kiki records expenses, moves money into goals, sets budgets or opens the right screen for you.
- **📸 Receipt scan**: snap a receipt, ILMU Vision reads the items. Discounts and SST are spread across items so the total matches. Falls back to in-browser OCR if vision fails.
- **🌊 Tide Log**: quick "drop a coin" add, entries grouped by day, search and filters.
- **🫙 Jars**: savings goals that fill up like jars, with a per-day target to hit your deadline.
- **⚓ Harbor**: subscriptions that charge themselves on their billing day, plus an AI check on which ones are worth keeping.
- **🔮 Insights**: 6-month trend, weekday rhythm, repeated purchases, and a monthly *spending personality* (which of 7 creatures were you this month?).
- **🕵️ Case File**: ask "where did my money go?" and get a detective-style dossier: suspects, leaks, timeline, what to do next. Printable.
- **🤔 Think Twice**: about to buy something? Get GO / WAIT 48h / SKIP, how many work hours it costs, and how long it delays your goals.
- **🧭 Welcome tour**: 10 quick steps for first-timers, replayable from the Me screen.
- Leftover money carries into next month, so a good month actually counts.

## Try it

👉 **https://func-island.onrender.com**

Everyone who opens the site gets their own empty island (RM0 everywhere), like a brand new user. Want to poke around with data first? Pick *Explore demo island* on the welcome screen.

> [!NOTE]
> It's on Render's free plan. If nobody has visited for a while, the first load takes about a minute while the server wakes up. Online islands also reset whenever the server restarts, so don't use the demo for your real money.

## Run locally

You need **Java 17+** and **Node 18+** (Node only builds the React UI; the backend is pure Java).

**1. Set your ILMU key once** (PowerShell):

```powershell
[Environment]::SetEnvironmentVariable("ILMUCODE_API_KEY", "sk-...your key...", "User")
```

The key stays in the Java backend's environment. It never reaches the browser or any file.

**2. Build and start:**

```powershell
powershell -ExecutionPolicy Bypass -File start.ps1
```

**3.** Open http://localhost:8787 and choose *Start a fresh island* or *Explore demo island*.

<details>
<summary>Working on the frontend with hot reload</summary>

Run `backend/run.ps1`, then:

```powershell
cd frontend; npm run dev
```

Open http://localhost:5173. Vite forwards `/api` to the Java server on :8787.

</details>

### Deploy your own copy

1. Fork this repo.
2. On [Render](https://render.com): **New → Blueprint**, pick your fork. It reads [render.yaml](render.yaml) and the [Dockerfile](Dockerfile).
3. Paste your ILMU key as `ILMUCODE_API_KEY` when it asks. It's stored in Render only, never in git.

## How it works

```
React (Vite)  ──fetch /api/*──▶  Java HTTP server  ──▶  .txt files per island
                                       │
                                       └──▶  ILMU API (chat, reports, receipt vision)
```

No login. Locally there's one island stored in `backend/data/`. Online, the browser makes a random island id and sends it as an `X-Island-Id` header, and the server keeps each visitor's files in `data/islands/<id>/`.

```
backend/    src/pulau/*.java   pure Java, no frameworks
frontend/   React + Vite + framer-motion, one component per screen
docs/       project documentation (PDF, with UML)
start.ps1   one-click build & run
```

### The Java rules we had to follow

This was built under strict FOP rules for the backend. Here's where each one lives:

| Rule | How |
|---|---|
| No Java Collections | Plain arrays + a counter everywhere: `Transaction[]` in `TransactionRepo`, `SavingsGoal[]`, `Subscription[]`, `double[]` budgets, `Island[]` for loaded visitors. Even the JSON parser (`Json`, `JB`) is hand-written on arrays. The only `java.util` import is `concurrent.Executors` for the server's thread pool |
| Inheritance & polymorphism | `abstract Transaction` → `Expense` → `SubscriptionCharge`, plus `Income` and `SavingsTransfer`, each overriding `type()`, `signedAmount()`, `isSpending()`... `abstract SpendingPersona` has 7 subclasses. `abstract PulauException` subclasses override `httpStatus()` |
| Custom exceptions | `InvalidInputException`, `InvalidAmountException`, `NotFoundException`, `InsufficientFundsException`, `StorageException`, `AiServiceException`. `Server.handle()` turns each into its own HTTP status |
| File I/O | `TextFile` writes UTF-8, pipe-delimited `.txt` files (tmp-then-rename so a crash can't half-write them) and skips corrupted lines on load: `transactions.txt`, `goals.txt`, `subscriptions.txt`, `budgets.txt`, `profile.txt`, `personality.txt` |
| AI | ILMU only, through `IlmuClient`: `ilmu-glm-5.3-flash` for chat, `ilmu-glm-5.3` for reports, `ilmu-vision-v1.3` for receipts |

<details>
<summary><b>Business rules</b></summary>

- Amounts must be more than RM0 and less than RM1,000,000 (`InvalidAmountException`). Dates are `yyyy-MM-dd`; future receipt dates get clamped to today.
- "Spent" doesn't include money moved into jars (`SavingsTransfer`). It still counts in cash flow.
- You can't withdraw more from a goal than you saved (`InsufficientFundsException`). Deposits and withdrawals are logged as transactions too.
- Subscriptions charge on billing day 1–28. Missed months are back-filled when the data loads, and each month is charged once only (`lastCharged`).
- Budgets are per category per month (0 = none). Orange at 80%, red past 100%.
- **Weather score** = 100 − (projected spending ÷ income − 0.7) × 120, minus 8 per over-budget category. Early in the month it blends in last month's pace.
- **Think Twice** starts at 100. Points come off for eating a big share of your wallet, leaving under RM15/day, a negative balance, or costing over 10 work hours. Points come back for real needs or a low cost-per-use. ≥70 GO, 40–69 WAIT, under 40 SKIP.
- **Spending personality**: 7 creature classes score your month, the top one wins, then ILMU writes tips for you. Cached per month in `personality.txt`.

</details>

<details>
<summary><b>REST API</b></summary>

| Method & path | What it does |
|---|---|
| `GET /api/health` | Server and AI key status |
| `GET/PUT /api/profile` | Name, university, monthlyIncome, hourlyWage, mbti, islandName... |
| `GET /api/transactions?month=yyyy-MM\|all` | List, newest first |
| `POST /api/transactions` | `{type: EXPENSE\|INCOME, amount, category, note, date}` |
| `DELETE /api/transactions/{id}` | Delete one |
| `GET /api/summary?month=` | Everything the dashboard needs |
| `PUT /api/budgets` | `{category, limit}` |
| `GET/POST /api/goals`, `DELETE /api/goals/{id}` | Savings goals |
| `POST /api/goals/{id}/deposit` · `/withdraw` | `{amount}` |
| `GET/POST /api/subscriptions`, `PUT/DELETE /api/subscriptions/{id}` | Subscriptions |
| `POST /api/ai/chat` | `{message, history[]}` → reply + what Kiki did |
| `POST /api/ai/receipt` | `{image}` or `{text}`, plus `record: items\|total\|none` |
| `POST /api/ai/impulse` | `{item, price, need, usesPerMonth, wallet?}` |
| `GET /api/ai/personality?month=&refresh=1` | Monthly spending personality |
| `POST /api/ai/investigate` | `{month, question}` → case file |
| `POST /api/ai/vibe-check` | `{month}` → does each expense fit you? |
| `POST /api/ai/money-quiz` | `{answers:[{q,a}]}` → money personality |
| `POST /api/ai/subscriptions-advice` | Keep or cut, per subscription |
| `POST /api/month/reset?month=` | Clear one month |
| `POST /api/demo/seed` · `POST /api/reset` | Load demo data / wipe everything |

Errors come back as `{"error": "...", "kind": "InvalidAmountException"}` with that exception's HTTP status.

</details>

## Credits

- Brand logos from [Simple Icons](https://simpleicons.org) (CC0). Custom subscriptions use the site's favicon.
- AI by [ILMU](https://ilmu.ai).

<div align="center">

Made with ☕ and too much nasi lemak by **Team Uptown Func**

</div>
