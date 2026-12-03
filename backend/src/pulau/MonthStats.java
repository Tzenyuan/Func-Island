package pulau;

import java.time.LocalDate;
import java.time.YearMonth;

/** Analytics for one month, computed only with plain arrays. */
public class MonthStats {
    public final String month;
    public double income, spending, savingsMoved;
    public final double[] catSpend = new double[Categories.EXPENSE.length];
    public final int[] catCount = new int[Categories.EXPENSE.length];
    public final double[] incomeByCat = new double[Categories.INCOME.length];
    public final double[] daySpend;
    public final double[] weekdaySpend = new double[7]; // Mon..Sun
    public int spendCount, smallCount;
    public double weekendSpend;
    public double fixedSpend; // subscription charges this month
    public final Transaction[] largest = new Transaction[5];
    public int largestCount = 0;
    public int daysInMonth, daysElapsed;

    // "merchant"/note frequency table: parallel arrays + counter
    public String[] notes = new String[32];
    public double[] noteTotal = new double[32];
    public int[] noteCount = new int[32];
    public int noteSize = 0;

    public MonthStats(Transaction[] txs, String month) {
        this.month = month;
        YearMonth ym = YearMonth.parse(month);
        daysInMonth = ym.lengthOfMonth();
        LocalDate today = LocalDate.now();
        if (ym.equals(YearMonth.from(today))) daysElapsed = today.getDayOfMonth();
        else if (ym.isAfter(YearMonth.from(today))) daysElapsed = 0;
        else daysElapsed = daysInMonth;
        daySpend = new double[daysInMonth];

        for (Transaction t : txs) {
            if (!t.month().equals(month)) continue;
            if (t instanceof Income && "goal".equals(t.getSource())) {
                // money taken back out of a jar is not new income: it just reverses savings
                savingsMoved -= t.getAmount();
            } else if (t instanceof Income) {
                income += t.getAmount();
                for (int i = 0; i < Categories.INCOME.length; i++)
                    if (Categories.INCOME[i].equals(t.getCategory())) incomeByCat[i] += t.getAmount();
            } else if (t.isSpending()) {
                double a = t.getAmount();
                spending += a;
                if (t instanceof SubscriptionCharge) fixedSpend += a; // charged once a month, not a daily habit
                spendCount++;
                if (a < 15) smallCount++;
                int ci = Categories.expenseIndex(t.getCategory());
                if (ci >= 0) { catSpend[ci] += a; catCount[ci]++; }
                LocalDate d = LocalDate.parse(t.getDate());
                daySpend[d.getDayOfMonth() - 1] += a;
                int wd = d.getDayOfWeek().getValue() - 1;
                weekdaySpend[wd] += a;
                if (wd >= 5) weekendSpend += a;
                insertLargest(t);
                addNote(t.getNote().isEmpty() ? t.getCategory() : t.getNote(), a);
            } else {
                savingsMoved += t.getAmount();
            }
        }
    }

    private void insertLargest(Transaction t) {
        int pos = largestCount;
        while (pos > 0 && largest[pos - 1].getAmount() < t.getAmount()) pos--;
        if (pos >= largest.length) return;
        int last = Math.min(largestCount, largest.length - 1);
        for (int i = last; i > pos; i--) largest[i] = largest[i - 1];
        largest[pos] = t;
        if (largestCount < largest.length) largestCount++;
    }

    private void addNote(String raw, double amount) {
        String key = raw.trim().toLowerCase();
        if (key.length() > 40) key = key.substring(0, 40);
        for (int i = 0; i < noteSize; i++) {
            if (notes[i].equals(key)) { noteTotal[i] += amount; noteCount[i]++; return; }
        }
        if (noteSize == notes.length) {
            String[] n = new String[noteSize * 2]; double[] t = new double[noteSize * 2]; int[] c = new int[noteSize * 2];
            for (int i = 0; i < noteSize; i++) { n[i] = notes[i]; t[i] = noteTotal[i]; c[i] = noteCount[i]; }
            notes = n; noteTotal = t; noteCount = c;
        }
        notes[noteSize] = key; noteTotal[noteSize] = amount; noteCount[noteSize] = 1; noteSize++;
    }

    /** Index of the note with the highest total, after excluding the given indices. */
    private int topNoteIndex(boolean[] used) {
        int best = -1;
        for (int i = 0; i < noteSize; i++) if (!used[i] && (best < 0 || noteTotal[i] > noteTotal[best])) best = i;
        return best;
    }

    public double share(int catIdx) { return spending <= 0 ? 0 : catSpend[catIdx] / spending; }
    public double weekendShare() { return spending <= 0 ? 0 : weekendSpend / spending; }
    public double smallShare() { return spendCount == 0 ? 0 : (double) smallCount / spendCount; }
    public double savingsRate() {
        double base = income > 0 ? income : 0;
        if (base <= 0) return 0;
        return Math.max(-1, Math.min(1, (income - spending) / base));
    }
    /** Daily pace of day-to-day spending. Subscriptions are fixed monthly charges, so they are left out of the pace. */
    public double burnPerDay() { return daysElapsed == 0 ? 0 : (spending - fixedSpend) / daysElapsed; }
    /** Spent so far + the daily pace for the days still left (subscriptions are counted once, not multiplied). */
    public double projected() { return spending + burnPerDay() * Math.max(0, daysInMonth - daysElapsed); }

    public int topCategory() {
        int best = 0;
        for (int i = 1; i < catSpend.length; i++) if (catSpend[i] > catSpend[best]) best = i;
        return best;
    }

    public int peakDay() {
        int best = 0;
        for (int i = 1; i < daySpend.length; i++) if (daySpend[i] > daySpend[best]) best = i;
        return best + 1;
    }

    public void writeJson(JB j, BudgetRepo budgets) {
        j.o().kv("month", month).kv("income", income).kv("spending", spending).kv("savingsMoved", savingsMoved)
         .kv("net", income - spending - savingsMoved).kv("spendCount", spendCount).kv("smallCount", smallCount)
         .kv("weekendShare", weekendShare()).kv("savingsRate", savingsRate()).kv("burnPerDay", burnPerDay())
         .kv("projected", projected()).kv("daysInMonth", daysInMonth).kv("daysElapsed", daysElapsed)
         .kv("peakDay", peakDay());
        j.k("categories").a();
        for (int i = 0; i < Categories.EXPENSE.length; i++) {
            j.o().kv("name", Categories.EXPENSE[i]).kv("spent", catSpend[i]).kv("count", catCount[i])
             .kv("budget", budgets == null ? 0 : budgets.get(i)).kv("share", share(i)).c();
        }
        j.e();
        j.k("incomeSources").a();
        for (int i = 0; i < Categories.INCOME.length; i++)
            if (incomeByCat[i] > 0) j.o().kv("name", Categories.INCOME[i]).kv("amount", incomeByCat[i]).c();
        j.e();
        j.k("daily").a();
        for (double d : daySpend) j.v(d);
        j.e();
        j.k("weekday").a();
        for (double d : weekdaySpend) j.v(d);
        j.e();
        j.k("largest").a();
        for (int i = 0; i < largestCount; i++) largest[i].writeJson(j);
        j.e();
        j.k("topNotes").a();
        boolean[] used = new boolean[noteSize];
        for (int n = 0; n < 6; n++) {
            int idx = topNoteIndex(used);
            if (idx < 0) break;
            used[idx] = true;
            j.o().kv("note", notes[idx]).kv("total", noteTotal[idx]).kv("count", noteCount[idx]).c();
        }
        j.e();
        j.c();
    }

    /** Plain-text fact sheet sent to the AI so it reasons on real numbers instead of guessing. */
    public String factsForAi(BudgetRepo budgets, MonthStats previous) {
        StringBuilder sb = new StringBuilder();
        sb.append("Month: ").append(month).append(" (day ").append(daysElapsed).append(" of ").append(daysInMonth).append(")\n");
        sb.append(String.format("Income RM%.2f, spending RM%.2f, moved to savings RM%.2f, net RM%.2f%n",
                income, spending, savingsMoved, income - spending - savingsMoved));
        sb.append(String.format("Transactions: %d, small (<RM15): %d, weekend share %.0f%%, burn RM%.2f/day, projected month RM%.2f%n",
                spendCount, smallCount, weekendShare() * 100, burnPerDay(), projected()));
        sb.append("By category:\n");
        for (int i = 0; i < Categories.EXPENSE.length; i++) {
            if (catSpend[i] <= 0 && (budgets == null || budgets.get(i) <= 0)) continue;
            sb.append(String.format("- %s: RM%.2f (%d txns, %.0f%%)", Categories.EXPENSE[i], catSpend[i], catCount[i], share(i) * 100));
            if (budgets != null && budgets.get(i) > 0) sb.append(String.format(", budget RM%.2f", budgets.get(i)));
            if (previous != null) sb.append(String.format(", last month RM%.2f", previous.catSpend[i]));
            sb.append('\n');
        }
        sb.append("Largest expenses:\n");
        for (int i = 0; i < largestCount; i++) sb.append("- ").append(largest[i].getDate()).append(' ').append(largest[i].describe()).append('\n');
        sb.append("Most frequent / costly items:\n");
        boolean[] used = new boolean[noteSize];
        for (int n = 0; n < 6; n++) {
            int idx = topNoteIndex(used);
            if (idx < 0) break;
            used[idx] = true;
            sb.append(String.format("- %s: %dx, RM%.2f%n", notes[idx], noteCount[idx], noteTotal[idx]));
        }
        String[] wd = {"Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"};
        sb.append("By weekday: ");
        for (int i = 0; i < 7; i++) sb.append(wd[i]).append(String.format(" RM%.0f  ", weekdaySpend[i]));
        sb.append('\n');
        if (previous != null) sb.append(String.format("Previous month spending RM%.2f, income RM%.2f%n", previous.spending, previous.income));
        return sb.toString();
    }
}
