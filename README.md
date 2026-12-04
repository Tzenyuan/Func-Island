# 🏝️ Func Island: your money, as a tiny island

By team **Uptown Funk**.

A budget app for Malaysian university students and teenagers. You don't look at a spreadsheet; you look after an **island**:

| On the island | Means |
|---|---|
| 🏗️ Buildings (Hawker Street, Bus Terminal, Bazaar Mall…) | Spending categories. They grow taller as you spend more |
| 🟢🟠🔴 Dot on each price tag / 💨 smoke | Budget status: green = fine, orange = near the limit, red dot + smoke = over budget |
| ⛵ Ships at sea | Income sources (allowance, PTPTN, part-time…), sized by amount |
| 🗼 Lighthouse | Average progress of your savings goals |
| ⚓ Pier boats | Your subscriptions, with their logos |
| ☀️⛅🌧️⛈️ Weather | Financial health: how projected spending compares with income |
| 🌙 Night sky | Real time of day |

## Live demo

Try it online: **https://func-island.onrender.com**

Every visitor gets their own private island that starts completely empty (RM0 everywhere), just like a new user. Your browser keeps a random island id and sends it with each request (`X-Island-Id` header); the Java server stores each island's text files in its own folder, `data/islands/<id>/`, so nobody sees anyone else's money. Want sample data? Choose *Explore demo island* on the welcome screen. The site runs on Render's free plan: the first visit after a quiet spell can take about a minute to wake up, and Render's free disk is wiped whenever the server restarts or redeploys, so online islands are not kept forever.

## Deploy your own (Render, free)

1. Fork this repo.
2. On [render.com](https://render.com): **New → Blueprint**, pick the repo. It uses [render.yaml](render.yaml) and the [Dockerfile](Dockerfile).
3. When Render asks, paste your ILMU key as `ILMUCODE_API_KEY`. It is stored only in Render, never in git.

## Run it

1. **ILMU API key** (once): create a key in the ILMU console, then in PowerShell:
   ```powershell
   [Environment]::SetEnvironmentVariable("ILMUCODE_API_KEY", "sk-...your key...", "User")
   ```
   The key lives only in the Java backend's environment. It is never sent to the browser or written to any file.
2. **Start** (needs Java 17+ and Node 18+; Node is only used to build the React UI):
   ```powershell
   powershell -ExecutionPolicy Bypass -File start.ps1
   ```
3. Open **http://localhost:8787**. On first launch choose *Start a fresh island* or *Explore demo island*.

Frontend development with hot reload: run `backend/run.ps1`, then `cd frontend; npm run dev` and open http://localhost:5173 (Vite proxies `/api` to :8787).

## Users

Running locally there is one user per installation (a student/teen), stored straight in `backend/data/`. Online (`--per-visitor`, used by the Dockerfile) each browser gets its own island folder under `data/islands/`. No login either way.

## Screens (bottom dock)

| Screen | What it does |
|---|---|
| 🏝️ **Island** | Dashboard. Tap a building to see its spending and set its monthly budget. Shows the weather, an island report and the latest transactions |
| 🌊 **Tide Log** | Expense/income tracker. A "drop a coin" quick-add with category pebbles, day-grouped postcards, search, filters, delete, and 📸 receipt scan |
| 🫙 **Jars** | Savings goals shown as jars that fill with liquid. Deposit, withdraw, deadline and per-day target |
| ⚓ **Harbor** | Subscriptions with brand logos (Netflix, Spotify, YouTube…) or any custom app. They auto-record every month on their billing day. Pause/resume, and an AI audit for each subscription |
| 🔮 **Insights** | Analytics: 6-month trend, spending flower, daily tide and projection, weekday rhythm, budgets, repeated purchases. Includes the **monthly spending personality** card |
| 🕵️ **Case File** | Financial Investigation Mode: "Where did my money go?" produces an official-looking dossier with verdict, suspects, leaks, timeline and actions. It can be printed or saved as PDF |
| 🤔 **Think Twice** | Impulse control. Enter an item and its price to get a score, a verdict (GO / WAIT 48h / SKIP), work-hours equivalent, goal delay and days of food |
| 🦦 **Me** | Profile, MBTI picker, AI money-personality quiz, **vibe check** (does each expense fit your personality?), demo data and reset |
| 🐱 **Kiki** (floating) | AI chat. Type "nasi lemak RM6.50 and grab RM9" and it records both, updates goals and budgets, or opens the right screen |

## Business rules

- Amounts must be > RM0 and < RM1,000,000 (otherwise `InvalidAmountException`). Dates use `yyyy-MM-dd`, and future receipt dates are clamped to today.
- **Spending** excludes money moved into savings jars (`SavingsTransfer`). Those count in cash flow but not as "spent".
- A goal withdrawal can't exceed what's saved (`InsufficientFundsException`). Deposits and withdrawals are also logged as transactions.
- Subscriptions charge on billing day 1–28 every month. Missed months are back-filled automatically when the server starts or the data is requested, and each month is charged only once (`lastCharged`).
- Budgets are per category per month (0 = no budget). The island flag turns orange at 80% and red above 100%.
- **Health/weather** = 100 − (projected month spending ÷ income − 0.7) × 120, minus 8 per over-budget category. Early in the month the projection blends in last month's daily pace.
- **Think Twice score** starts at 100. Points come off for the share of remaining wallet the item takes, under RM15/day left, a negative balance and more than 10 work hours. Points are added for a "need" or a low cost-per-use. ≥70 GO, 40–69 WAIT, <40 SKIP.
- **Spending personality**: 7 creature classes each score the month; the highest score wins, then ILMU writes personalised suggestions. The result is cached per month in `personality.txt`.
- Receipts: ILMU Vision extracts items, prices and categories. Discount/tax is spread across items so the recorded total matches the receipt. If vision fails, Tesseract OCR runs in the browser and ILMU structures the text.

## How the Java requirements are met

| Requirement | Where |
|---|---|
| **No Java Collections** | Every store uses plain arrays and a counter: `Transaction[] items + int count` (`TransactionRepo`), `SavingsGoal[]` (`GoalRepo`), `Subscription[]` (`SubscriptionRepo`), `double[]` budgets (`BudgetRepo`), `String[]` profile values, and parallel arrays in `MonthStats`. The JSON parser/builder (`Json`, `JB`) is hand-written with arrays too. There are no `java.util` imports except `java.util.concurrent.Executors` (a thread pool for the HTTP server, not a collection) |
| **Inheritance & polymorphism** | `abstract Transaction` → `Expense` → `SubscriptionCharge`, plus `Income` and `SavingsTransfer`. Each overrides `type()`, `signedAmount()`, `emoji()`, `isSpending()` and `describe()`. `abstract SpendingPersona` has 7 subclasses overriding `match()` and `baseTips()`. `abstract PulauException` subclasses override `httpStatus()` |
| **Custom exceptions** | `PulauException` (base), `InvalidInputException`, `InvalidAmountException`, `NotFoundException`, `InsufficientFundsException`, `StorageException`, `AiServiceException`. They are thrown in models and repos and caught in `Server.handle()`, which turns each into its own HTTP status, and per action in the AI chat |
| **File I/O** | `TextFile` reads and writes UTF-8 pipe-delimited `.txt` files in each island's folder (`backend/data/` locally, `data/islands/<id>/` online), using atomic tmp-then-rename writes, escaping, and skipping corrupted lines. Files: `transactions.txt`, `goals.txt`, `subscriptions.txt`, `budgets.txt`, `profile.txt`, `personality.txt`. Everything reloads at startup |
| **REST API** | JDK `com.sun.net.httpserver`, JSON in/out (below) |
| **AI** | ILMU only (`IlmuClient`): `https://api.ilmu.ai/v1/chat/completions`, using models `ilmu-glm-5.3-flash` (chat and parsing), `ilmu-glm-5.3` (reports) and `ilmu-vision-v1.3` (receipts) |

## REST API

| Method & path | Purpose |
|---|---|
| `GET /api/health` | Server and AI-key status |
| `GET/PUT /api/profile` | Read/update profile (name, university, monthlyIncome, hourlyWage, mbti, islandName…) |
| `GET /api/transactions?month=yyyy-MM\|all` | List (newest first) |
| `POST /api/transactions` | `{type: EXPENSE\|INCOME, amount, category, note, date}` |
| `DELETE /api/transactions/{id}` | Delete |
| `GET /api/summary?month=` | Dashboard data: stats, categories, daily, weekday, trend, goals, subscriptions, weather |
| `PUT /api/budgets` | `{category, limit}` |
| `GET/POST /api/goals`, `DELETE /api/goals/{id}` | Savings goals |
| `POST /api/goals/{id}/deposit` · `/withdraw` | `{amount}` |
| `GET/POST /api/subscriptions`, `PUT/DELETE /api/subscriptions/{id}` | Subscriptions |
| `POST /api/ai/chat` | `{message, history[]}` → reply + executed actions |
| `POST /api/ai/receipt` | `{image: dataURL}` or `{text}`, plus `record: items\|total\|none` |
| `POST /api/ai/impulse` | `{item, price, need, usesPerMonth, wallet?}` |
| `GET /api/ai/personality?month=&refresh=1` | Monthly spending personality |
| `POST /api/ai/investigate` | `{month, question}` → case file |
| `POST /api/ai/vibe-check` | `{month}` → per-expense personality fit |
| `POST /api/ai/money-quiz` | `{answers:[{q,a}]}` → money personality saved to profile |
| `POST /api/ai/subscriptions-advice` | Verdict and tip per subscription |
| `POST /api/demo/seed` · `POST /api/reset` | Demo data / wipe |

Errors always come back as `{"error": "...", "kind": "InvalidAmountException"}` with the exception's HTTP status.

## Project layout

```
backend/   src/pulau/*.java  (pure Java, no frameworks)   data/*.txt   run.ps1
frontend/  React + Vite + framer-motion; src/components/*.jsx (one file per screen)
start.ps1  one-click build & run
```

Brand logos come from [Simple Icons](https://simpleicons.org) (CC0). Custom subscriptions use the site's favicon.
