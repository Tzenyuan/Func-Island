package pulau;

/** Money received: allowance, PTPTN, part-time wages, scholarships... */
public class Income extends Transaction {
    public Income(String id, double amount, String category, String note, String date, String source)
            throws InvalidInputException {
        super(id, amount, Categories.normalizeIncome(category), note, date, source);
    }

    @Override public String type() { return "INCOME"; }
    @Override public double signedAmount() { return amount; }
    @Override public boolean isSpending() { return false; }
    @Override public String emoji() {
        switch (category) {
            case "PTPTN": return "🎓";
            case "Part-time": return "💼";
            case "Scholarship": return "🏅";
            case "Family": return "🧧";
            default: return "💰";
        }
    }
    @Override public String describe() { return emoji() + " received RM" + String.format("%.2f", amount) + " from " + category; }
}
