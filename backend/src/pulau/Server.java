package pulau;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.concurrent.Executors;

/**
 * Func Island REST API server (JDK built-in HttpServer, no frameworks).
 * Also serves the built React app from ../frontend/dist so the whole app runs on one port.
 */
public class Server {
    private Islands islands;
    private File staticRoot;

    public static void main(String[] args) throws Exception {
        // hosts such as Render tell the app which port to use through the PORT environment variable
        int port = System.getenv("PORT") != null ? Integer.parseInt(System.getenv("PORT")) : 8787;
        boolean perVisitor = false;
        String data = "data";
        String web = "../frontend/dist";
        // --per-visitor (used online): every browser gets its own private island that starts at RM0
        for (String a : args) if (a.equals("--per-visitor")) perVisitor = true;
        for (int i = 0; i < args.length - 1; i++) {
            if (args[i].equals("--port")) port = Integer.parseInt(args[i + 1]);
            if (args[i].equals("--data")) data = args[i + 1];
            if (args[i].equals("--web")) web = args[i + 1];
        }
        TextFile.dataDir = data;
        Server s = new Server();
        s.islands = new Islands(perVisitor);
        s.start(port, new File(web));
    }

    void start(int port, File web) throws IOException {
        staticRoot = web;
        try {
            if (!islands.perVisitor()) islands.loadLocal();
        } catch (StorageException e) {
            System.err.println("Failed to load data: " + e.getMessage());
        }
        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        server.createContext("/", this::handle);
        server.setExecutor(Executors.newFixedThreadPool(8));
        server.start();
        System.out.println("🏝️  Func Island running at http://localhost:" + port);
        System.out.println("   Data folder: " + new File(TextFile.dataDir).getAbsolutePath());
        System.out.println("   Mode: " + (islands.perVisitor() ? "one private island per visitor" : "single local island"));
        System.out.println("   ILMU AI key: " + (islands.aiConfigured() ? "found ✔" : "MISSING (set ILMUCODE_API_KEY)"));
    }

    // ------------------------------------------------------------------
    private void handle(HttpExchange ex) throws IOException {
        String path = ex.getRequestURI().getPath();
        String method = ex.getRequestMethod();
        ex.getResponseHeaders().add("Access-Control-Allow-Origin", "*");
        ex.getResponseHeaders().add("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
        ex.getResponseHeaders().add("Access-Control-Allow-Headers", "Content-Type, X-Island-Id");
        if (method.equals("OPTIONS")) { send(ex, 204, "", "text/plain"); return; }
        if (!path.startsWith("/api/")) { serveStatic(ex, path); return; }

        try {
            String json = route(method, path, ex);
            send(ex, 200, json, "application/json; charset=utf-8");
        } catch (PulauException e) {
            // every custom exception maps itself to an HTTP status (polymorphism)
            send(ex, e.httpStatus(), new JB().o().kv("error", e.getMessage()).kv("kind", e.getClass().getSimpleName()).c().toString(),
                 "application/json; charset=utf-8");
        } catch (RuntimeException e) {
            e.printStackTrace();
            send(ex, 500, new JB().o().kv("error", "Unexpected server error: " + e).kv("kind", "Internal").c().toString(),
                 "application/json; charset=utf-8");
        }
    }

    private String route(String method, String path, HttpExchange ex) throws PulauException, IOException {
        String[] seg = path.substring(5).split("/"); // after "/api/"
        String r = seg[0];
        String id = seg.length > 1 ? seg[1] : null;
        String sub = seg.length > 2 ? seg[2] : null;
        String month = query(ex, "month");

        // these two do not belong to any island
        if (r.equals("health")) return new JB().o().kv("ok", true).kv("aiConfigured", islands.aiConfigured()).kv("perVisitor", islands.perVisitor()).kv("today", LocalDate.now().toString()).c().toString();
        if (r.equals("meta")) return "{\"expenseCategories\":" + Categories.jsonArray(Categories.EXPENSE)
                     + ",\"incomeCategories\":" + Categories.jsonArray(Categories.INCOME) + "}";

        // every other request works on the caller's own island
        String islandId = ex.getRequestHeaders().getFirst("X-Island-Id");
        App app = islands.app(islandId);
        AiService ai = islands.ai(islandId);

        // auto-record subscriptions that fell due since the last request
        app.subscriptions.processDue(app.transactions);

        switch (r) {
            case "profile":
                if (method.equals("PUT")) app.profile.update(body(ex));
                return app.profile.toJson();

            case "transactions":
                if (method.equals("GET")) {
                    JB j = new JB().a();
                    String m = month == null || month.equals("all") ? null : App.monthOrNow(month);
                    for (Transaction t : app.transactions.list(m)) t.writeJson(j);
                    return j.e().toString();
                }
                if (method.equals("POST")) {
                    Json b = body(ex);
                    String type = b.str("type", "EXPENSE").toUpperCase();
                    Transaction t = type.equals("INCOME")
                        ? app.addIncome(b.num("amount", -1), b.str("category", "Others"), b.str("note", ""), b.str("date", ""), "manual")
                        : app.addExpense(b.num("amount", -1), b.str("category", "Others"), b.str("note", ""), b.str("date", ""), "manual");
                    JB j = new JB();
                    t.writeJson(j);
                    return j.toString();
                }
                if (method.equals("DELETE") && id != null) {
                    for (Transaction x : app.transactions.list(null))
                        if (x.getId().equals(id) && x instanceof SubscriptionCharge)
                            throw new InvalidInputException("This is an automatic subscription charge. Pause or delete the subscription in Harbour instead.");
                    Transaction t = app.transactions.remove(id);
                    JB j = new JB();
                    t.writeJson(j);
                    return j.toString();
                }
                break;

            case "summary":
                return summary(app, App.monthOrNow(month));

            case "budgets":
                if (method.equals("PUT")) {
                    Json b = body(ex);
                    app.budgets.set(b.str("category", ""), b.num("limit", -1));
                    return "{\"ok\":true}";
                }
                break;

            case "goals":
                if (method.equals("GET")) return goalsJson(app);
                if (method.equals("POST") && id == null) {
                    Json b = body(ex);
                    app.addGoal(b.str("name", ""), b.str("emoji", "🎯"), b.num("target", -1), b.str("deadline", ""));
                    return goalsJson(app);
                }
                if (method.equals("POST") && "deposit".equals(sub)) {
                    app.deposit(app.goals.find(id), body(ex).num("amount", -1));
                    return goalsJson(app);
                }
                if (method.equals("POST") && "withdraw".equals(sub)) {
                    app.withdraw(app.goals.find(id), body(ex).num("amount", -1));
                    return goalsJson(app);
                }
                if (method.equals("DELETE") && id != null) { app.goals.remove(id); return goalsJson(app); }
                break;

            case "subscriptions":
                if (method.equals("GET")) return subsJson(app);
                if (method.equals("POST")) {
                    Json b = body(ex);
                    app.addSubscription(b.str("name", ""), b.num("amount", -1), (int) b.num("billingDay", 1),
                        b.str("domain", ""), b.bool("chargeThisMonth", true));
                    return subsJson(app);
                }
                if (method.equals("PUT") && id != null) {
                    Json b = body(ex);
                    Subscription s = app.subscriptions.find(id);
                    s.update(b.str("name", s.getName()), b.num("amount", s.getAmount()), (int) b.num("billingDay", s.getBillingDay()),
                        b.str("domain", ""), b.bool("active", s.isActive()));
                    app.subscriptions.save();
                    s.syncThisMonth(app.transactions, java.time.LocalDate.now()); // this month's charge follows the edit
                    app.subscriptions.processDue(app.transactions);
                    return subsJson(app);
                }
                if (method.equals("DELETE") && id != null) {
                    // removing a subscription also removes this month's charge, so Harbour and the Tide Log match; earlier months stay
                    app.subscriptions.remove(id);
                    app.transactions.removeCharges(id, java.time.YearMonth.now().toString());
                    return subsJson(app);
                }
                break;

            case "ai":
                if (id == null) break;
                switch (id) {
                    case "chat": return ai.chat(body(ex));
                    case "receipt": return ai.receipt(body(ex));
                    case "impulse": return ai.impulse(body(ex));
                    case "personality": return ai.personality(App.monthOrNow(month), "1".equals(query(ex, "refresh")));
                    case "investigate": return ai.investigate(body(ex));
                    case "vibe-check": return ai.vibeCheck(body(ex));
                    case "money-quiz": return ai.moneyQuiz(body(ex));
                    case "subscriptions-advice": return ai.subscriptionAdvice();
                    default: break;
                }
                break;

            case "demo":
                if (method.equals("POST")) { app.seedDemo(); return "{\"ok\":true}"; }
                break;

            case "month":
                if (method.equals("POST") && "reset".equals(id)) {
                    if (month == null || month.isEmpty()) throw new InvalidInputException("Which month? Use ?month=yyyy-MM");
                    int n = app.transactions.clearMonth(App.monthOrNow(month));
                    return new JB().o().kv("ok", true).kv("removed", n).c().toString();
                }
                break;

            case "reset":
                if (method.equals("POST")) { app.resetAll(); return "{\"ok\":true}"; }
                break;

            default: break;
        }
        throw new NotFoundException("Endpoint", method + " " + path);
    }

    // ------------------------------------------------------------------
    private String summary(App app, String month) {
        MonthStats s = app.stats(month);
        JB j = new JB().o().k("stats");
        s.writeJson(j, app.budgets);

        // 6-month trend
        YearMonth ym = YearMonth.parse(month);
        j.k("trend").a();
        for (int back = 5; back >= 0; back--) {
            MonthStats m = app.stats(ym.minusMonths(back).toString());
            j.o().kv("month", m.month).kv("income", m.income).kv("spending", m.spending).kv("saved", m.savingsMoved).c();
        }
        j.e();

        // all-time wallet balance
        // carryIn: whatever was left at the end of the previous month (all earlier months added up) rolls into this one
        double wallet = 0, carryIn = 0, inMonth = 0;
        for (Transaction t : app.transactions.list(null)) {
            wallet += t.signedAmount();
            if (t.month().compareTo(month) < 0) carryIn += t.signedAmount();
            else if (t.month().equals(month)) inMonth += t.signedAmount();
        }
        carryIn = Math.round(carryIn * 100.0) / 100.0;
        j.kv("carryIn", carryIn).kv("carryOut", Math.round((carryIn + inMonth) * 100.0) / 100.0);
        j.kv("wallet", wallet).kv("totalSaved", app.goals.totalSaved()).kv("subsMonthly", app.subscriptions.monthlyTotal())
         .kv("budgetTotal", app.budgets.total()).kv("expectedIncome", app.profile.getNum("monthlyIncome", 0));

        // island "weather": overall health 0..100
        // money carried over from last month counts as money you have this month
        double income = Math.max(s.income, app.profile.getNum("monthlyIncome", 0)) + Math.max(0, carryIn);
        double health = 70;
        // Early in the month a single big day would dominate the projection, so blend in last month's daily pace.
        MonthStats prev = app.stats(ym.minusMonths(1).toString());
        double prevBurn = prev.burnPerDay(); // last month's day-to-day pace (subscriptions excluded)
        double w = prevBurn > 0 ? Math.min(1.0, s.daysElapsed / 10.0) : 1.0;
        double pace = w * s.burnPerDay() + (1 - w) * prevBurn;
        double projected = s.spending + pace * Math.max(0, s.daysInMonth - s.daysElapsed);
        if (income > 0) health = 100 - Math.max(0, (projected / income) - 0.7) * 120;
        j.kv("projected", projected).kv("pace", pace);
        int over = 0;
        for (int i = 0; i < Categories.EXPENSE.length; i++) if (app.budgets.get(i) > 0 && s.catSpend[i] > app.budgets.get(i)) over++;
        health -= over * 8;
        health = Math.max(0, Math.min(100, health));
        j.kv("health", health).kv("overBudgetCount", over)
         .kv("weather", health >= 75 ? "sunny" : health >= 50 ? "cloudy" : health >= 25 ? "rainy" : "stormy");

        j.k("goals").a();
        for (SavingsGoal g : app.goals.all()) g.writeJson(j);
        j.e();
        j.k("subscriptions").a();
        LocalDate today = LocalDate.now();
        for (Subscription x : app.subscriptions.all()) x.writeJson(j, today);
        j.e();
        j.k("recent").a();
        Transaction[] recent = app.transactions.list(month);
        for (int i = 0; i < Math.min(8, recent.length); i++) recent[i].writeJson(j);
        j.e();
        return j.c().toString();
    }

    private String goalsJson(App app) {
        JB j = new JB().a();
        for (SavingsGoal g : app.goals.all()) g.writeJson(j);
        return j.e().toString();
    }

    private String subsJson(App app) {
        JB j = new JB().o().kv("monthlyTotal", app.subscriptions.monthlyTotal()).k("items").a();
        LocalDate today = LocalDate.now();
        for (Subscription s : app.subscriptions.all()) s.writeJson(j, today);
        return j.e().c().toString();
    }

    // ------------------------------------------------------------------
    private static Json body(HttpExchange ex) throws IOException, InvalidInputException {
        byte[] bytes = ex.getRequestBody().readAllBytes();
        return Json.parse(new String(bytes, StandardCharsets.UTF_8));
    }

    private static String query(HttpExchange ex, String key) {
        String q = ex.getRequestURI().getRawQuery();
        if (q == null) return null;
        for (String part : q.split("&")) {
            int eq = part.indexOf('=');
            if (eq > 0 && part.substring(0, eq).equals(key))
                return URLDecoder.decode(part.substring(eq + 1), StandardCharsets.UTF_8);
        }
        return null;
    }

    private static void send(HttpExchange ex, int status, String body, String type) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", type);
        ex.getResponseHeaders().set("Cache-Control", "no-store"); // money numbers must always be fresh
        ex.sendResponseHeaders(status, status == 204 ? -1 : bytes.length);
        if (status != 204) try (OutputStream os = ex.getResponseBody()) { os.write(bytes); }
        ex.close();
    }

    private void serveStatic(HttpExchange ex, String path) throws IOException {
        if (staticRoot == null || !staticRoot.exists()) {
            send(ex, 200, "<h1>Func Island API is running</h1><p>Build the frontend (npm run build) or use the Vite dev server on :5173.</p>", "text/html");
            return;
        }
        File f = new File(staticRoot, path.equals("/") ? "index.html" : path.substring(1));
        // block path traversal
        if (!f.getCanonicalPath().startsWith(staticRoot.getCanonicalPath()) || !f.isFile()) f = new File(staticRoot, "index.html");
        String name = f.getName();
        String type = name.endsWith(".html") ? "text/html; charset=utf-8" : name.endsWith(".js") ? "application/javascript"
            : name.endsWith(".css") ? "text/css" : name.endsWith(".svg") ? "image/svg+xml" : name.endsWith(".png") ? "image/png"
            : name.endsWith(".woff2") ? "font/woff2" : name.endsWith(".json") ? "application/json" : "application/octet-stream";
        byte[] bytes = Files.readAllBytes(f.toPath());
        ex.getResponseHeaders().set("Content-Type", type);
        ex.sendResponseHeaders(200, bytes.length);
        try (OutputStream os = ex.getResponseBody()) { os.write(bytes); }
        ex.close();
    }
}
