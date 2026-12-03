package pulau;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;

/**
 * Abstract parent of every money movement. Subclasses (Expense, Income, SubscriptionCharge, SavingsTransfer)
 * override type(), signedAmount(), emoji() and describe().
 */
public abstract class Transaction {
    protected String id;
    protected double amount;
    protected String category;
    protected String note;
    protected String date;    // yyyy-MM-dd
    protected String source;  // manual | chat | receipt | subscription | goal | demo

    protected Transaction(String id, double amount, String category, String note, String date, String source)
            throws InvalidInputException {
        if (Double.isNaN(amount) || amount <= 0 || amount >= 1_000_000) throw new InvalidAmountException(amount);
        this.id = id;
        this.amount = Math.round(amount * 100.0) / 100.0;
        this.category = category;
        this.note = note == null ? "" : note.trim();
        this.date = validDate(date);
        this.source = source == null || source.isEmpty() ? "manual" : source;
    }

    public static String validDate(String d) throws InvalidInputException {
        if (d == null || d.trim().isEmpty()) return LocalDate.now().toString();
        try { return LocalDate.parse(d.trim()).toString(); }
        catch (DateTimeParseException e) { throw new InvalidInputException("Invalid date '" + d + "'. Use yyyy-MM-dd."); }
    }

    // ----- polymorphic behaviour -----
    public abstract String type();
    /** Positive for money in, negative for money out. */
    public abstract double signedAmount();
    public abstract String emoji();
    /** Whether this counts towards "spending" analytics. */
    public abstract boolean isSpending();

    public String describe() {
        return emoji() + " " + type().toLowerCase() + " RM" + String.format("%.2f", amount)
                + " (" + category + (note.isEmpty() ? "" : ", " + note) + ")";
    }

    // ----- getters -----
    public String getId() { return id; }
    public double getAmount() { return amount; }
    public String getCategory() { return category; }
    public String getNote() { return note; }
    public String getDate() { return date; }
    public String getSource() { return source; }
    public String month() { return date.substring(0, 7); }

    // ----- persistence -----
    public String toFileLine() {
        return type() + "|" + id + "|" + amount + "|" + TextFile.esc(category) + "|" + TextFile.esc(note)
                + "|" + date + "|" + source;
    }

    /** Factory: rebuilds the correct subclass from a saved line. */
    public static Transaction fromFileLine(String line) throws StorageException {
        String[] p = TextFile.split(line);
        if (p.length < 7) throw new StorageException("Corrupted transaction line: " + line);
        try {
            double amt = Double.parseDouble(p[2]);
            switch (p[0]) {
                case "EXPENSE": return new Expense(p[1], amt, p[3], p[4], p[5], p[6]);
                case "INCOME": return new Income(p[1], amt, p[3], p[4], p[5], p[6]);
                case "SUBSCRIPTION": return new SubscriptionCharge(p[1], amt, p[4], p[5], p.length > 7 ? p[7] : "");
                case "SAVINGS": return new SavingsTransfer(p[1], amt, p[4], p[5]);
                default: throw new StorageException("Unknown transaction type: " + p[0]);
            }
        } catch (NumberFormatException | InvalidInputException e) {
            throw new StorageException("Corrupted transaction line: " + line, e);
        }
    }

    public void writeJson(JB j) {
        j.o().kv("id", id).kv("type", type()).kv("amount", amount).kv("signed", signedAmount())
         .kv("category", category).kv("note", note).kv("date", date).kv("source", source)
         .kv("emoji", emoji()).kv("spending", isSpending());
        extraJson(j);
        j.c();
    }

    /** Subclasses can add their own fields to the JSON. */
    protected void extraJson(JB j) { }
}
