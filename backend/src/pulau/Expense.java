package pulau;

/** Money spent in one of the expense categories. */
public class Expense extends Transaction {
    private static final String[] EMOJI = {"🍜", "🚌", "🛍️", "🎮", "💡", "📚", "💊", "📺", "🪙"};

    public Expense(String id, double amount, String category, String note, String date, String source)
            throws InvalidInputException {
        super(id, amount, Categories.normalizeExpense(category), note, date, source);
    }

    @Override public String type() { return "EXPENSE"; }
    @Override public double signedAmount() { return -amount; }
    @Override public boolean isSpending() { return true; }
    @Override public String emoji() {
        int i = Categories.expenseIndex(category);
        return i >= 0 ? EMOJI[i] : "🪙";
    }
}
