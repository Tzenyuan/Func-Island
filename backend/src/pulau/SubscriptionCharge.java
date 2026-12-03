package pulau;

/**
 * An expense created automatically every month by a Subscription.
 * It remembers which subscription made it (subId), so Harbour and the Tide Log always stay in step.
 */
public class SubscriptionCharge extends Expense {
    private String subId; // id of the Subscription that created this charge ("" for charges saved before this was tracked)

    public SubscriptionCharge(String id, double amount, String subscriptionName, String date, String subId) throws InvalidInputException {
        super(id, amount, "Subscriptions", subscriptionName, date, "subscription");
        this.subId = subId == null ? "" : subId;
    }

    public String getSubId() { return subId; }
    public void linkTo(String subId) { this.subId = subId; }

    /** Keeps this charge matching its subscription after the subscription is edited in Harbour. */
    public void syncWith(String name, double amount) throws InvalidInputException {
        if (Double.isNaN(amount) || amount <= 0 || amount >= 1_000_000) throw new InvalidAmountException(amount);
        this.note = name;
        this.amount = Math.round(amount * 100.0) / 100.0;
    }

    @Override public String type() { return "SUBSCRIPTION"; }
    @Override public String emoji() { return "🔁"; }
    @Override public String describe() { return "🔁 auto-charged " + note + " RM" + String.format("%.2f", amount); }
    @Override public String toFileLine() { return super.toFileLine() + "|" + subId; }
    @Override protected void extraJson(JB j) { j.kv("subId", subId); }
}
