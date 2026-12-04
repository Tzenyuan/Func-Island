package pulau;

/**
 * Monthly spending limit per expense category. Uses a plain double[] aligned with Categories.EXPENSE
 * (0 = no limit). Persisted to data/budgets.txt as "Category|limit".
 */
public class BudgetRepo {
    private static final String FILE = "budgets.txt";
    /** Folder of the island this store belongs to. */
    private final String dir;

    public BudgetRepo(String dir) { this.dir = dir; }
    private final double[] limits = new double[Categories.EXPENSE.length];

    public synchronized void load() throws StorageException {
        TextFile.Lines lines = TextFile.read(dir, FILE);
        for (int i = 0; i < lines.count; i++) {
            String[] p = TextFile.split(lines.lines[i]);
            int idx = p.length >= 2 ? Categories.expenseIndex(p[0]) : -1;
            if (idx < 0) { System.err.println("[warn] bad budget line: " + lines.lines[i]); continue; }
            try { limits[idx] = Double.parseDouble(p[1]); }
            catch (NumberFormatException e) { System.err.println("[warn] bad budget amount: " + lines.lines[i]); }
        }
    }

    public synchronized void save() throws StorageException {
        String[] lines = new String[limits.length];
        for (int i = 0; i < limits.length; i++) lines[i] = Categories.EXPENSE[i] + "|" + limits[i];
        TextFile.write(dir, FILE, "category|monthlyLimit (0 = none)", lines, limits.length);
    }

    public synchronized void set(String category, double limit) throws InvalidInputException, StorageException {
        int idx = Categories.expenseIndex(Categories.normalizeExpense(category));
        if (idx < 0) throw new InvalidInputException("Unknown category: " + category);
        if (Double.isNaN(limit) || limit < 0 || limit >= 1_000_000) throw new InvalidAmountException(limit);
        limits[idx] = Math.round(limit * 100.0) / 100.0;
        save();
    }

    public synchronized double get(int idx) { return limits[idx]; }

    public synchronized double total() {
        double t = 0;
        for (double l : limits) t += l;
        return t;
    }

    public synchronized void clear() throws StorageException {
        for (int i = 0; i < limits.length; i++) limits[i] = 0;
        save();
    }
}
