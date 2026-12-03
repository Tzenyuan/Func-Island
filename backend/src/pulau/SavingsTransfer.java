package pulau;

/** Money moved from wallet into a savings goal. Leaves the wallet, but is not "spending". */
public class SavingsTransfer extends Transaction {
    public SavingsTransfer(String id, double amount, String goalName, String date) throws InvalidInputException {
        super(id, amount, Categories.SAVINGS, goalName, date, "goal");
    }
    @Override public String type() { return "SAVINGS"; }
    @Override public double signedAmount() { return -amount; }
    @Override public boolean isSpending() { return false; }
    @Override public String emoji() { return "🏝️"; }
    @Override public String describe() { return "🏝️ saved RM" + String.format("%.2f", amount) + " into " + note; }
}
