package pulau;

import java.time.LocalDate;
import java.time.YearMonth;

/** Holds all repositories and the business operations shared by the REST API and the AI chat. */
public class App {
    /** Folder holding this island's text files. */
    public final String dir;
    public final TransactionRepo transactions;
    public final GoalRepo goals;
    public final SubscriptionRepo subscriptions;
    public final BudgetRepo budgets;
    public final Profile profile;
    public final IlmuClient ai;

    public App(String dir, IlmuClient ai) {
        this.dir = dir;
        this.ai = ai;
        transactions = new TransactionRepo(dir);
        goals = new GoalRepo(dir);
        subscriptions = new SubscriptionRepo(dir);
        budgets = new BudgetRepo(dir);
        profile = new Profile(dir);
    }

    public void loadAll() throws StorageException {
        profile.load();
        transactions.load();
        goals.load();
        subscriptions.load();
        budgets.load();
        int charged = subscriptions.processDue(transactions);
        if (charged > 0) System.out.println("Auto-recorded " + charged + " subscription charge(s).");
    }

    // ---------- operations ----------
    public Transaction addExpense(double amount, String category, String note, String date, String source)
            throws InvalidInputException, StorageException {
        return transactions.add(new Expense(transactions.newId(), amount, category, note, date, source));
    }

    public Transaction addIncome(double amount, String category, String note, String date, String source)
            throws InvalidInputException, StorageException {
        return transactions.add(new Income(transactions.newId(), amount, category, note, date, source));
    }

    public SavingsGoal addGoal(String name, String emoji, double target, String deadline) throws InvalidInputException, StorageException {
        return goals.add(new SavingsGoal(goals.newId(), name, emoji, target, 0, deadline));
    }

    /** Moves wallet money into a goal: updates the goal and records a SavingsTransfer. */
    public SavingsGoal deposit(SavingsGoal g, double amount) throws InvalidInputException, StorageException {
        g.deposit(amount);
        goals.save();
        transactions.add(new SavingsTransfer(transactions.newId(), amount, g.getName(), null));
        return g;
    }

    public SavingsGoal withdraw(SavingsGoal g, double amount)
            throws InvalidInputException, InsufficientFundsException, StorageException {
        g.withdraw(amount);
        goals.save();
        transactions.add(new Income(transactions.newId(), amount, "Others", "Withdrawn from goal: " + g.getName(), null, "goal"));
        return g;
    }

    public Subscription addSubscription(String name, double amount, int billingDay, String domain, boolean chargeThisMonth)
            throws InvalidInputException, StorageException {
        YearMonth now = YearMonth.now();
        // If not charging this month, start from next month.
        String start = chargeThisMonth ? now.toString() : now.plusMonths(1).toString();
        Subscription s = subscriptions.add(new Subscription(subscriptions.newId(), name, amount, billingDay, domain, start, "", true));
        subscriptions.processDue(transactions);
        return s;
    }

    public MonthStats stats(String month) {
        return new MonthStats(transactions.list(month), month);
    }

    public static String monthOrNow(String m) throws InvalidInputException {
        if (m == null || m.isEmpty()) return YearMonth.now().toString();
        try { return YearMonth.parse(m).toString(); }
        catch (RuntimeException e) { throw new InvalidInputException("Month must be yyyy-MM"); }
    }

    /** Short context string for AI prompts. */
    public String contextForAi(String month) {
        MonthStats s = stats(month);
        StringBuilder sb = new StringBuilder();
        sb.append("Today: ").append(LocalDate.now()).append(" (").append(LocalDate.now().getDayOfWeek()).append(")\n");
        sb.append("User profile: ").append(profile.summaryForAi()).append('\n');
        sb.append(String.format("This month so far: income RM%.2f, spent RM%.2f, saved RM%.2f%n", s.income, s.spending, s.savingsMoved));
        SavingsGoal[] gs = goals.all();
        sb.append("Savings goals: ");
        if (gs.length == 0) sb.append("none");
        for (SavingsGoal g : gs) sb.append(String.format("[id=%s name=%s saved RM%.2f / RM%.2f] ", g.getId(), g.getName(), g.getSaved(), g.getTarget()));
        sb.append('\n');
        Subscription[] subs = subscriptions.all();
        sb.append("Subscriptions: ");
        if (subs.length == 0) sb.append("none");
        for (Subscription x : subs) sb.append(String.format("[%s RM%.2f/month] ", x.getName(), x.getAmount()));
        sb.append('\n');
        return sb.toString();
    }

    // ---------- demo data ----------
    public void seedDemo() throws InvalidInputException, StorageException {
        transactions.clear();
        goals.clear();
        subscriptions.clear();
        budgets.clear();
        LocalDate today = LocalDate.now();
        YearMonth thisM = YearMonth.from(today);
        for (int back = 2; back >= 0; back--) {
            YearMonth m = thisM.minusMonths(back);
            int lastDay = back == 0 ? today.getDayOfMonth() : m.lengthOfMonth();
            addIncome(600, "Allowance", "Monthly allowance from parents", m.atDay(1).toString(), "demo");
            if (lastDay >= 10) addIncome(back == 1 ? 260 : 180, "Part-time", "Cafe shifts", m.atDay(Math.min(10, lastDay)).toString(), "demo");
            if (back == 2 && lastDay >= 5) addIncome(1300, "PTPTN", "PTPTN semester disbursement", m.atDay(5).toString(), "demo");
            String[][] pattern = {
                {"Food", "Nasi lemak + teh tarik", "6.5"}, {"Food", "Mamak supper", "12"}, {"Transport", "Grab to campus", "9.8"},
                {"Food", "Chicken rice", "8.5"}, {"Food", "Bubble tea", "11.9"}, {"Shopping", "Shopee haul", "38.9"},
                {"Transport", "LRT top-up", "20"}, {"Food", "Cafeteria lunch", "7"}, {"Entertainment", "Cinema GSC", "18"},
                {"Education", "Printing notes", "5.6"}, {"Food", "McD with friends", "16.4"}, {"Shopping", "Uniqlo tee", "49.9"},
                {"Bills", "Prepaid reload", "30"}, {"Food", "Grocery 99 Speedmart", "27.7"}, {"Health", "Pharmacy", "14.5"},
                {"Food", "Bubble tea", "12.9"}, {"Entertainment", "Karaoke night", "25"}, {"Food", "Mamak supper", "10"}
            };
            int k = back * 5;
            for (int day = 1; day <= lastDay; day++) {
                int perDay = (day % 7 == 6 || day % 7 == 0) ? 2 : 1;
                for (int n = 0; n < perDay; n++) {
                    String[] p = pattern[k % pattern.length];
                    k++;
                    double amt = Double.parseDouble(p[2]) * (1 + ((k * 7) % 5 - 2) * 0.05);
                    addExpense(amt, p[0], p[1], m.atDay(day).toString(), "demo");
                }
            }
        }
        SavingsGoal laptop = addGoal("New laptop", "💻", 3200, today.plusMonths(6).toString());
        SavingsGoal trip = addGoal("Langkawi trip", "🏖️", 800, today.plusMonths(3).toString());
        addGoal("Emergency fund", "🛟", 1000, "");
        deposit(laptop, 450);
        deposit(trip, 120);
        budgets.set("Food", 450);
        budgets.set("Transport", 120);
        budgets.set("Shopping", 100);
        budgets.set("Entertainment", 80);
        addSubscription("Netflix", 28, 3, "netflix.com", true);
        addSubscription("Spotify Student", 7.9, 12, "spotify.com", true);
        addSubscription("YouTube Premium", 17.9, 20, "youtube.com", true);
        addSubscription("iCloud+ 50GB", 3.9, 8, "icloud.com", true);
        if (profile.get("name").isEmpty()) {
            Json p;
            try { p = Json.parse("{\"name\":\"Aina\",\"university\":\"Universiti Malaya\",\"monthlyIncome\":780,\"onboarded\":true}"); }
            catch (InvalidInputException e) { throw new StorageException("seed failed", e); }
            profile.update(p);
        }
    }

    public void resetAll() throws StorageException {
        transactions.clear();
        goals.clear();
        subscriptions.clear();
        budgets.clear();
        profile.reset();
        java.io.File pc = TextFile.file(dir, "personality.txt");
        if (pc.exists()) pc.delete();
    }
}
