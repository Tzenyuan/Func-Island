package pulau;

import java.time.LocalDate;
import java.time.YearMonth;

/** All AI-powered features. Every prompt is grounded on real numbers computed in Java. */
public class AiService {
    private final App app;

    public AiService(App app) { this.app = app; }

    private static final String VOICE =
        "You are Kiki, a cute, warm, slightly cheeky money buddy for Malaysian university students and teenagers. "
      + "Currency is RM. You may sprinkle light Manglish (lah, kan, jom) but stay clear and helpful. Never invent numbers that are not given.";

    // =====================================================================
    // 1. Chat: natural sentence -> actions executed on the data
    // =====================================================================
    public String chat(Json body) throws PulauException {
        String message = body.str("message", "").trim();
        if (message.isEmpty()) throw new InvalidInputException("Message is empty.");
        if (message.length() > 2000) throw new InvalidInputException("Message too long (max 2000 characters).");

        // up to 8 previous turns, stored in parallel plain arrays
        Json hist = body.get("history");
        String[] roles = new String[8];
        String[] contents = new String[8];
        int hc = 0;
        if (hist != null && hist.type == Json.ARR) {
            int start = Math.max(0, hist.size() - 8);
            for (int i = start; i < hist.size(); i++) {
                Json h = hist.at(i);
                String r = h.str("role", "user");
                roles[hc] = r.equals("assistant") ? "assistant" : "user";
                contents[hc] = h.str("content", "");
                hc++;
            }
        }

        String month = YearMonth.now().toString();
        String system = VOICE + "\n\nYou can change the user's budget data. Read the user's message and decide which actions to run.\n"
            + app.contextForAi(month)
            + "Expense categories: " + String.join(", ", Categories.EXPENSE) + "\n"
            + "Income categories: " + String.join(", ", Categories.INCOME) + "\n"
            + "Reply ONLY with JSON of this shape:\n"
            + "{\"reply\":\"short friendly reply (max 3 sentences)\",\"actions\":[ ... ]}\n"
            + "Allowed actions (use as many as needed, or none for plain questions):\n"
            + "{\"type\":\"add_expense\",\"amount\":5,\"category\":\"Food\",\"note\":\"lunch\",\"date\":\"yyyy-MM-dd\"}\n"
            + "{\"type\":\"add_income\",\"amount\":100,\"category\":\"Part-time\",\"note\":\"tutoring\",\"date\":\"yyyy-MM-dd\"}\n"
            + "{\"type\":\"add_goal\",\"name\":\"Concert\",\"target\":300,\"emoji\":\"🎤\",\"deadline\":\"yyyy-MM-dd or empty\"}\n"
            + "{\"type\":\"deposit_goal\",\"goal\":\"goal id or name\",\"amount\":50}\n"
            + "{\"type\":\"withdraw_goal\",\"goal\":\"goal id or name\",\"amount\":50}\n"
            + "{\"type\":\"set_budget\",\"category\":\"Food\",\"limit\":400}\n"
            + "{\"type\":\"add_subscription\",\"name\":\"Netflix\",\"amount\":28,\"billingDay\":5,\"domain\":\"netflix.com\"}\n"
            + "{\"type\":\"undo_last\"}  (delete the most recent transaction)\n"
            + "{\"type\":\"navigate\",\"screen\":\"island|tide|goals|harbor|insights|casefile|thinktwice|me\",\"prefill\":\"optional text\"}\n"
            + "Rules: dates default to today; words like 'yesterday' are relative to today. "
            + "If the user asks where their money went / for a report, navigate to casefile. "
            + "If they ask whether they should buy something, navigate to thinktwice with prefill \"item|price\". "
            + "If information like the amount is missing, ask in the reply and return no action. "
            + "Do not add actions for things already recorded in earlier turns.";

        String raw = app.ai.chatWithHistory(IlmuClient.TEXT_MODEL, system, roles, contents, hc, message);
        Json parsed;
        try { parsed = Json.parseLoose(raw); }
        catch (InvalidInputException e) {
            // AI answered in plain text: still useful as a reply
            return new JB().o().kv("reply", raw).k("results").a().e().kv("navigate", "").kv("prefill", "").c().toString();
        }

        JB out = new JB().o().kv("reply", parsed.str("reply", "Done!"));
        out.k("results").a();
        String navigate = "", prefill = "";
        Json actions = parsed.get("actions");
        if (actions != null && actions.type == Json.ARR) {
            for (int i = 0; i < actions.size(); i++) {
                Json a = actions.at(i);
                String type = a.str("type", "");
                if (type.equals("navigate")) { navigate = a.str("screen", ""); prefill = a.str("prefill", ""); continue; }
                try {
                    String text = runAction(type, a);
                    out.o().kv("ok", true).kv("type", type).kv("text", text).c();
                } catch (PulauException e) {   // custom exceptions caught per action so one bad action doesn't kill the rest
                    out.o().kv("ok", false).kv("type", type).kv("text", e.getMessage()).c();
                }
            }
        }
        out.e().kv("navigate", navigate).kv("prefill", prefill).c();
        return out.toString();
    }

    private String runAction(String type, Json a) throws PulauException {
        switch (type) {
            case "add_expense": {
                Transaction t = app.addExpense(a.num("amount", -1), a.str("category", "Others"), a.str("note", ""), a.str("date", ""), "chat");
                return t.describe();
            }
            case "add_income": {
                Transaction t = app.addIncome(a.num("amount", -1), a.str("category", "Others"), a.str("note", ""), a.str("date", ""), "chat");
                return t.describe();
            }
            case "add_goal": {
                SavingsGoal g = app.addGoal(a.str("name", ""), a.str("emoji", "🎯"), a.num("target", -1), a.str("deadline", ""));
                return "🎯 new goal " + g.getName() + " (RM" + String.format("%.0f", g.getTarget()) + ")";
            }
            case "deposit_goal": {
                SavingsGoal g = app.deposit(app.goals.findLoose(a.str("goal", null)), a.num("amount", -1));
                return "🏝️ saved into " + g.getName() + String.format(" (now RM%.2f)", g.getSaved());
            }
            case "withdraw_goal": {
                SavingsGoal g = app.withdraw(app.goals.findLoose(a.str("goal", null)), a.num("amount", -1));
                return "↩️ withdrew from " + g.getName() + String.format(" (now RM%.2f)", g.getSaved());
            }
            case "set_budget": {
                app.budgets.set(a.str("category", ""), a.num("limit", -1));
                return "📏 " + Categories.normalizeExpense(a.str("category", "")) + " budget set to RM" + String.format("%.0f", a.num("limit", 0));
            }
            case "add_subscription": {
                int day = (int) a.num("billingDay", LocalDate.now().getDayOfMonth());
                Subscription s = app.addSubscription(a.str("name", ""), a.num("amount", -1), Math.max(1, Math.min(28, day)), a.str("domain", ""), true);
                return "🔁 subscription " + s.getName() + String.format(" RM%.2f/month", s.getAmount());
            }
            case "undo_last": {
                Transaction[] all = app.transactions.list(null);
                if (all.length == 0) throw new NotFoundException("Transaction", "latest");
                // newest by id, not date, so "undo" removes what was just added
                Transaction newest = null;
                for (Transaction t : all) if (!(t instanceof SubscriptionCharge) && (newest == null || Integer.parseInt(t.getId().substring(1)) > Integer.parseInt(newest.getId().substring(1)))) newest = t;
                if (newest == null) throw new NotFoundException("Transaction", "latest");
                app.transactions.remove(newest.getId());
                return "🗑️ removed " + newest.describe();
            }
            default:
                throw new InvalidInputException("Unknown action '" + type + "'");
        }
    }

    // =====================================================================
    // 2. Receipt / invoice scanning
    // =====================================================================
    private static final String RECEIPT_SCHEMA =
        "{\"merchant\":\"\",\"date\":\"yyyy-MM-dd or empty\",\"items\":[{\"name\":\"\",\"price\":0,\"category\":\"\"}],\"total\":0,\"discount\":0,\"tax\":0}";

    private String receiptInstructions() {
        return "Extract every purchased line item from this receipt / invoice / bill. price = final line price in RM (quantity x unit). "
             + "Assign each item a category from: " + String.join(", ", Categories.EXPENSE) + ". "
             + "Malaysian receipts write dates as DD/MM/YYYY (e.g. 03/12/2026 = 3 December 2026); output date as yyyy-MM-dd. "
             + "Ignore payment lines (cash, change, card, rounding). Put discounts/vouchers as a positive number in discount and SST/service charge in tax. "
             + "Reply ONLY JSON: " + RECEIPT_SCHEMA;
    }

    /** body: {image: dataURL} or {text: OCR text}; record: "items" | "total" | "none" (preview only). */
    public String receipt(Json body) throws PulauException {
        String image = body.str("image", "");
        String text = body.str("text", "");
        String mode = body.str("record", "items");
        Json r;
        String engine;
        if (!image.isEmpty()) {
            if (!image.startsWith("data:image/")) throw new InvalidInputException("Image must be a data URL (data:image/...).");
            if (image.length() > 12_000_000) throw new InvalidInputException("Image is too large. Please use a photo under 8MB.");
            String reply = app.ai.vision(receiptInstructions(), image);
            try { r = Json.parseLoose(reply); }
            catch (InvalidInputException e) { throw new AiServiceException("Could not read items from the receipt image."); }
            engine = "ilmu-vision";
        } else if (!text.isEmpty()) {
            r = app.ai.chatJson(IlmuClient.TEXT_MODEL, "You turn messy OCR text of Malaysian receipts into clean JSON.",
                    receiptInstructions() + "\n\nOCR TEXT:\n" + text);
            engine = "ocr+ilmu";
        } else {
            throw new InvalidInputException("Send an image or OCR text.");
        }

        String merchant = r.str("merchant", "").trim();
        String date = r.str("date", "");
        try { date = date.isEmpty() ? LocalDate.now().toString() : Transaction.validDate(date); }
        catch (InvalidInputException e) { date = LocalDate.now().toString(); }
        date = fixSwappedDate(date);
        if (LocalDate.parse(date).isAfter(LocalDate.now())) date = LocalDate.now().toString();

        Json items = r.get("items");
        if (items == null || items.type != Json.ARR || items.size() == 0)
            throw new InvalidInputException("No items found. Try a clearer, well-lit photo of the receipt.");

        double sum = 0;
        JB out = new JB().o().kv("engine", engine).kv("merchant", merchant).kv("date", date)
                .kv("total", r.num("total", 0)).kv("discount", r.num("discount", 0)).kv("tax", r.num("tax", 0));
        out.k("items").a();
        for (int i = 0; i < items.size(); i++) {
            Json it = items.at(i);
            double price = it.num("price", 0);
            if (price <= 0) continue;
            sum += price;
            out.o().kv("name", it.str("name", "Item")).kv("price", price)
               .kv("category", Categories.normalizeExpense(it.str("category", it.str("name", "")))).c();
        }
        out.e().kv("itemsSum", sum);

        // Auto-record
        out.k("recorded").a();
        if (mode.equals("items")) {
            double adjust = r.num("tax", 0) - r.num("discount", 0);
            for (int i = 0; i < items.size(); i++) {
                Json it = items.at(i);
                double price = it.num("price", 0);
                if (price <= 0) continue;
                // spread tax/discount proportionally so the recorded total matches the receipt
                double finalPrice = sum > 0 ? price + adjust * (price / sum) : price;
                if (finalPrice <= 0) continue;
                String note = it.str("name", "Item") + (merchant.isEmpty() ? "" : " @ " + merchant);
                try {
                    app.addExpense(finalPrice, Categories.normalizeExpense(it.str("category", it.str("name", ""))), note, date, "receipt").writeJson(out);
                } catch (InvalidInputException e) { /* skip one bad line, keep the rest */ }
            }
        } else if (mode.equals("total")) {
            double total = r.num("total", sum);
            if (total <= 0) total = sum;
            String cat = items.size() > 0 ? Categories.normalizeExpense(items.at(0).str("category", "Others")) : "Others";
            app.addExpense(total, cat, merchant.isEmpty() ? "Receipt" : merchant, date, "receipt").writeJson(out);
        }
        out.e().c();
        return out.toString();
    }

    /**
     * If day and month look swapped (US vs Malaysian format) and the swapped date is much closer to today
     * and not in the future, use the swapped one. A fresh receipt is far more likely than one from months ago.
     */
    static String fixSwappedDate(String iso) {
        LocalDate d = LocalDate.parse(iso);
        if (d.getDayOfMonth() > 12) return iso;
        LocalDate swapped;
        try { swapped = LocalDate.of(d.getYear(), d.getDayOfMonth(), d.getMonthValue()); }
        catch (java.time.DateTimeException e) { return iso; }
        LocalDate today = LocalDate.now();
        long origGap = Math.abs(java.time.temporal.ChronoUnit.DAYS.between(d, today));
        long swapGap = Math.abs(java.time.temporal.ChronoUnit.DAYS.between(swapped, today));
        if (!swapped.isAfter(today) && swapGap <= 45 && origGap > 45) return swapped.toString();
        return iso;
    }

    // =====================================================================
    // 3. Subscription advice
    // =====================================================================
    public String subscriptionAdvice() throws PulauException {
        Subscription[] subs = app.subscriptions.all();
        if (subs.length == 0) throw new InvalidInputException("Add a subscription first.");
        StringBuilder list = new StringBuilder();
        for (Subscription s : subs) list.append(String.format("- id=%s %s RM%.2f/month%s%n", s.getId(), s.getName(), s.getAmount(), s.isActive() ? "" : " (paused)"));
        MonthStats st = app.stats(YearMonth.now().toString());
        Json r = app.ai.chatJson(IlmuClient.TEXT_MODEL, VOICE,
            "Profile: " + app.profile.summaryForAi() + String.format("%nThis month income RM%.2f, spending RM%.2f.%n", st.income, st.spending)
          + "Subscriptions:\n" + list
          + "For EACH subscription give advice for a Malaysian student (student plans, family-plan splitting, cheaper local alternatives, "
          + "rotate/cancel if overlapping). verdict is one of keep|downgrade|share|cancel|rotate. "
          + "Reply ONLY JSON: {\"overall\":\"1-2 sentences\",\"potentialMonthlySaving\":0,\"items\":[{\"id\":\"s1\",\"verdict\":\"keep\",\"tip\":\"max 25 words\",\"saving\":0}]}");
        JB out = new JB().o().kv("overall", r.str("overall", "")).kv("potentialMonthlySaving", r.num("potentialMonthlySaving", 0));
        out.k("items").a();
        Json items = r.get("items");
        if (items != null) for (int i = 0; i < items.size(); i++) {
            Json it = items.at(i);
            out.o().kv("id", it.str("id", "")).kv("verdict", it.str("verdict", "keep")).kv("tip", it.str("tip", "")).kv("saving", it.num("saving", 0)).c();
        }
        return out.e().c().toString();
    }

    // =====================================================================
    // 4. Think Twice (impulse control)
    // =====================================================================
    public String impulse(Json body) throws PulauException {
        String item = body.str("item", "").trim();
        if (item.isEmpty()) throw new InvalidInputException("What do you want to buy?");
        double price = body.num("price", -1);
        if (price <= 0 || price >= 1_000_000) throw new InvalidAmountException(price);
        boolean need = body.bool("need", false);
        int usesPerMonth = (int) body.num("usesPerMonth", 0);

        MonthStats s = app.stats(YearMonth.now().toString());
        double income = body.num("monthlyIncome", app.profile.getNum("monthlyIncome", 0));
        if (income <= 0) income = s.income;
        double wallet = body.has("wallet") ? body.num("wallet", 0) : Math.max(0, Math.max(income, s.income) - s.spending - s.savingsMoved);
        double wage = app.profile.getNum("hourlyWage", 8);
        int daysLeft = Math.max(1, s.daysInMonth - s.daysElapsed + 1);
        double perDayAfter = (wallet - price) / daysLeft;
        double foodPerDay = s.daysElapsed == 0 ? 0 : s.catSpend[0] / s.daysElapsed;

        // goal impact: how many days this delays the nearest goal
        SavingsGoal[] gs = app.goals.all();
        String goalName = "";
        double goalDelayDays = 0;
        // average daily saving over the last 3 months (more stable than this month alone)
        double savedSum = s.savingsMoved;
        int daySum = s.daysElapsed;
        for (int back = 1; back <= 2; back++) {
            MonthStats p = app.stats(YearMonth.now().minusMonths(back).toString());
            savedSum += p.savingsMoved;
            daySum += p.daysInMonth;
        }
        double dailySave = Math.max(1, savedSum / Math.max(1, daySum));
        if (gs.length > 0) {
            SavingsGoal g = gs[0];
            for (SavingsGoal x : gs) if (x.progress() < 1 && (g.progress() >= 1 || x.progress() > g.progress())) g = x;
            goalName = g.getName();
            goalDelayDays = price / dailySave;
        }

        // scoring (0..100)
        double score = 100;
        double shareOfWallet = wallet <= 0 ? 2 : price / wallet;
        score -= Math.min(60, shareOfWallet * 100);
        if (perDayAfter < 15) score -= 15;
        if (perDayAfter < 0) score -= 25;
        if (need) score += 20;
        if (usesPerMonth > 0 && price / usesPerMonth < 5) score += 10;
        if (price / wage > 10) score -= 10;
        score = Math.max(0, Math.min(100, score));
        String verdict = score >= 70 ? "GO" : score >= 40 ? "WAIT" : "SKIP";

        JB out = new JB().o().kv("item", item).kv("price", price).kv("score", score).kv("verdict", verdict)
            .kv("wallet", wallet).kv("shareOfWallet", Math.min(9.99, shareOfWallet)).kv("workHours", price / wage)
            .kv("daysLeft", daysLeft).kv("perDayAfter", perDayAfter).kv("foodDays", foodPerDay > 0 ? price / foodPerDay : 0)
            .kv("goalName", goalName).kv("goalDelayDays", goalDelayDays)
            .kv("costPerUse", usesPerMonth > 0 ? price / usesPerMonth : 0);
        String comment = "", alternative = "";
        try {
            Json r = app.ai.chatJson(IlmuClient.TEXT_MODEL, VOICE,
                String.format("The user wants to buy '%s' for RM%.2f. %s. Wallet left this month RM%.2f, %d days left, "
                    + "it equals %.1f hours of part-time work, leaves RM%.2f/day. Nearest goal: %s. Our score %.0f/100 => %s.%n"
                    + "Profile: %s%nReply ONLY JSON: {\"comment\":\"2 sentences, honest and cute\",\"alternative\":\"a cheaper or smarter alternative, max 20 words\"}",
                    item, price, need ? "They say it's a NEED" : "They say it's a WANT", wallet, daysLeft, price / wage, perDayAfter,
                    goalName.isEmpty() ? "none" : goalName, score, verdict, app.profile.summaryForAi()));
            comment = r.str("comment", "");
            alternative = r.str("alternative", "");
        } catch (AiServiceException e) {
            comment = verdict.equals("GO") ? "Looks affordable this month. Enjoy it guilt-free!"
                    : verdict.equals("WAIT") ? "Sleep on it for 48 hours. If you still want it, it'll still be there."
                    : "This would hurt your wallet a lot right now. Skip it this time.";
        }
        return out.kv("comment", comment).kv("alternative", alternative).c().toString();
    }

    // =====================================================================
    // 5. Monthly spending personality (cached per month in data/personality.txt)
    // =====================================================================
    public String personality(String month, boolean refresh) throws PulauException {
        if (!refresh) {
            TextFile.Lines cache = TextFile.read(app.dir, "personality.txt");
            for (int i = 0; i < cache.count; i++) {
                String[] p = TextFile.split(cache.lines[i]);
                if (p.length >= 2 && p[0].equals(month)) return p[1];
            }
        }
        MonthStats s = app.stats(month);
        if (s.spendCount == 0) throw new InvalidInputException("No spending recorded in " + month + " yet.");
        SpendingPersona persona = SpendingPersona.classify(s);
        MonthStats prev = app.stats(YearMonth.parse(month).minusMonths(1).toString());

        JB out = new JB().o().kv("month", month).k("persona");
        persona.writeJson(out, s);
        out.k("scores").a();
        for (SpendingPersona p : SpendingPersona.all()) out.o().kv("name", p.name()).kv("emoji", p.emoji()).kv("score", p.match(s)).c();
        out.e();
        try {
            Json r = app.ai.chatJson(IlmuClient.SMART_MODEL, VOICE,
                "Facts:\n" + s.factsForAi(app.budgets, prev) + "Profile: " + app.profile.summaryForAi()
              + "\nThe user's spending personality this month is '" + persona.name() + "' (" + persona.tagline() + ").\n"
              + "Write a personalised monthly personality report. Reference real numbers. "
              + "Reply ONLY JSON: {\"summary\":\"3 sentences\",\"strengths\":[\"..\",\"..\"],\"watchouts\":[\"..\",\"..\"],"
              + "\"suggestions\":[\"specific action with RM amount\",\"..\",\"..\"],\"challenge\":\"a fun 7-day challenge\",\"nextMonthTarget\":0}");
            out.kv("summary", r.str("summary", "")).kv("challenge", r.str("challenge", "")).kv("nextMonthTarget", r.num("nextMonthTarget", 0));
            writeStrArray(out, "strengths", r.get("strengths"));
            writeStrArray(out, "watchouts", r.get("watchouts"));
            writeStrArray(out, "suggestions", r.get("suggestions"));
            out.kv("ai", true);
        } catch (AiServiceException e) {
            out.kv("summary", persona.tagline()).kv("challenge", "No-spend weekend: try spending RM0 this Saturday and Sunday.")
               .kv("nextMonthTarget", s.spending * 0.9).kv("ai", false).kv("aiError", e.getMessage());
            out.k("strengths").a().e().k("watchouts").a().e();
            out.k("suggestions").a();
            for (String t : persona.baseTips()) out.v(t);
            out.e();
        }
        String json = out.c().toString();
        saveCache(month, json);
        return json;
    }

    private void saveCache(String month, String json) throws StorageException {
        TextFile.Lines cache = TextFile.read(app.dir, "personality.txt");
        String[] lines = new String[cache.count + 1];
        int n = 0;
        for (int i = 0; i < cache.count; i++) if (!cache.lines[i].startsWith(month + "|")) lines[n++] = cache.lines[i];
        lines[n++] = month + "|" + TextFile.esc(json);
        TextFile.write(app.dir, "personality.txt", "month|reportJson", lines, n);
    }

    private static void writeStrArray(JB out, String key, Json arr) {
        out.k(key).a();
        if (arr != null && arr.type == Json.ARR) for (int i = 0; i < arr.size(); i++) {
            Json v = arr.at(i);
            out.v(v.type == Json.STR ? v.str : v.type == Json.OBJ ? v.str("text", v.str("title", "")) : "");
        }
        out.e();
    }

    // =====================================================================
    // 6. Financial Investigation Mode: "where did my money go?"
    // =====================================================================
    public String investigate(Json body) throws PulauException {
        String month = App.monthOrNow(body.str("month", ""));
        String question = body.str("question", "Where did my money go?");
        MonthStats s = app.stats(month);
        if (s.spendCount == 0) throw new InvalidInputException("Nothing to investigate in " + month + ": no spending recorded.");
        MonthStats prev = app.stats(YearMonth.parse(month).minusMonths(1).toString());
        StringBuilder subs = new StringBuilder();
        for (Subscription x : app.subscriptions.all()) subs.append(x.getName()).append(String.format(" RM%.2f; ", x.getAmount()));

        Json r = app.ai.chatJson(IlmuClient.SMART_MODEL,
            "You are a meticulous but friendly forensic accountant writing an official-looking investigation report (case file) for a Malaysian student. "
          + "Use ONLY the facts given. Every finding must cite RM amounts from the facts.",
            "Question from the user: " + question + "\nFACTS:\n" + s.factsForAi(app.budgets, prev)
          + "Subscriptions: " + (subs.length() == 0 ? "none" : subs.toString()) + "\nProfile: " + app.profile.summaryForAi()
          + "\nReply ONLY JSON: {\"caseTitle\":\"catchy title\",\"verdict\":\"one-sentence conclusion\",\"summary\":\"3-4 sentences\","
          + "\"suspects\":[{\"name\":\"category or habit\",\"amount\":0,\"evidence\":\"\",\"severity\":\"high|medium|low\"}],"
          + "\"leaks\":[{\"what\":\"small recurring leak\",\"monthlyCost\":0,\"fix\":\"\"}],"
          + "\"timeline\":[{\"when\":\"e.g. Week 2 / 14 Nov\",\"what\":\"\"}],"
          + "\"recommendations\":[\"action with RM amount\"],\"savingPotential\":0}");

        JB out = new JB().o().kv("month", month).kv("question", question)
            .kv("caseNo", "PD-" + month.replace("-", "") + "-" + String.format("%03d", s.spendCount))
            .kv("caseTitle", r.str("caseTitle", "The Case of the Vanishing Ringgit"))
            .kv("verdict", r.str("verdict", "")).kv("summary", r.str("summary", ""))
            .kv("savingPotential", r.num("savingPotential", 0));
        out.k("suspects").a();
        Json sus = r.get("suspects");
        if (sus != null) for (int i = 0; i < sus.size(); i++) {
            Json x = sus.at(i);
            out.o().kv("name", x.str("name", "")).kv("amount", x.num("amount", 0)).kv("evidence", x.str("evidence", "")).kv("severity", x.str("severity", "medium")).c();
        }
        out.e().k("leaks").a();
        Json leaks = r.get("leaks");
        if (leaks != null) for (int i = 0; i < leaks.size(); i++) {
            Json x = leaks.at(i);
            out.o().kv("what", x.str("what", "")).kv("monthlyCost", x.num("monthlyCost", 0)).kv("fix", x.str("fix", "")).c();
        }
        out.e().k("timeline").a();
        Json tl = r.get("timeline");
        if (tl != null) for (int i = 0; i < tl.size(); i++) out.o().kv("when", tl.at(i).str("when", "")).kv("what", tl.at(i).str("what", "")).c();
        out.e();
        writeStrArray(out, "recommendations", r.get("recommendations"));
        out.k("stats");
        s.writeJson(out, app.budgets);
        out.kv("prevSpending", prev.spending);
        return out.c().toString();
    }

    // =====================================================================
    // 7. Personality fit: MBTI / money-type vs each expense
    // =====================================================================
    public String vibeCheck(Json body) throws PulauException {
        String mbti = app.profile.get("mbti");
        String moneyType = app.profile.get("moneyType");
        if (mbti.isEmpty() && moneyType.isEmpty()) throw new InvalidInputException("Set your MBTI or take the money personality quiz first.");
        String month = App.monthOrNow(body.str("month", ""));
        Transaction[] txs = app.transactions.list(month);
        StringBuilder list = new StringBuilder();
        int n = 0;
        for (Transaction t : txs) {
            if (!t.isSpending()) continue;
            list.append(String.format("id=%s %s RM%.2f %s %s%n", t.getId(), t.getDate(), t.getAmount(), t.getCategory(), t.getNote()));
            if (++n >= 25) break;
        }
        if (n == 0) throw new InvalidInputException("No expenses in " + month + " to check.");
        Json r = app.ai.chatJson(IlmuClient.SMART_MODEL, VOICE,
            "User MBTI: " + (mbti.isEmpty() ? "unknown" : mbti) + ". Money personality: " + (moneyType.isEmpty() ? "unknown" : moneyType + " - " + app.profile.get("moneyTypeDesc"))
          + "\nFor each expense decide if it fits their personality and values (aligned), is a typical weakness for their type (off), or neutral. "
          + "Be playful but kind.\nExpenses:\n" + list
          + "Reply ONLY JSON: {\"fitScore\":0-100,\"summary\":\"2 sentences\",\"items\":[{\"id\":\"t1\",\"verdict\":\"aligned|off|neutral\",\"reason\":\"max 15 words\"}]}");
        JB out = new JB().o().kv("fitScore", r.num("fitScore", 50)).kv("summary", r.str("summary", "")).kv("mbti", mbti).kv("moneyType", moneyType);
        out.k("items").a();
        Json items = r.get("items");
        if (items != null) for (int i = 0; i < items.size(); i++) {
            Json it = items.at(i);
            String id = it.str("id", "");
            Transaction match = null;
            for (Transaction t : txs) if (t.getId().equals(id)) match = t;
            if (match == null) continue; // ignore hallucinated ids
            out.o().kv("id", id).kv("verdict", it.str("verdict", "neutral")).kv("reason", it.str("reason", ""))
               .kv("note", match.getNote()).kv("amount", match.getAmount()).kv("category", match.getCategory())
               .kv("emoji", match.emoji()).kv("date", match.getDate()).c();
        }
        return out.e().c().toString();
    }

    /** Money personality quiz: answers -> type, saved into the profile. */
    public String moneyQuiz(Json body) throws PulauException {
        Json answers = body.get("answers");
        if (answers == null || answers.type != Json.ARR || answers.size() < 4) throw new InvalidInputException("Please answer all quiz questions.");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < answers.size(); i++) {
            Json a = answers.at(i);
            sb.append("Q: ").append(a.str("q", "")).append("\nA: ").append(a.str("a", "")).append('\n');
        }
        Json r = app.ai.chatJson(IlmuClient.SMART_MODEL, VOICE,
            "Based on these quiz answers, give the user a money personality. Pick a cute animal archetype name. MBTI if known: "
          + app.profile.get("mbti") + "\n" + sb
          + "Reply ONLY JSON: {\"type\":\"e.g. The Cautious Owl\",\"emoji\":\"🦉\",\"description\":\"2 sentences\","
          + "\"values\":[\"what they value\"],\"strengths\":[\"..\"],\"watchouts\":[\"..\"],\"budgetStyle\":\"a budgeting method that suits them\"}");
        String type = r.str("type", "Mystery Money Creature");
        String desc = r.str("description", "");
        Json upd;
        upd = Json.parse(new JB().o().kv("moneyType", r.str("emoji", "✨") + " " + type).kv("moneyTypeDesc", desc).c().toString());
        app.profile.update(upd);
        JB out = new JB().o().kv("type", type).kv("emoji", r.str("emoji", "✨")).kv("description", desc).kv("budgetStyle", r.str("budgetStyle", ""));
        writeStrArray(out, "values", r.get("values"));
        writeStrArray(out, "strengths", r.get("strengths"));
        writeStrArray(out, "watchouts", r.get("watchouts"));
        return out.c().toString();
    }
}
