package pulau;

/** A savings goal, shown as a treasure chest / lighthouse on the island. */
public class SavingsGoal {
    private final String id;
    private String name;
    private String emoji;
    private double target;
    private double saved;
    private String deadline; // yyyy-MM-dd or ""

    public SavingsGoal(String id, String name, String emoji, double target, double saved, String deadline)
            throws InvalidInputException {
        if (name == null || name.trim().isEmpty()) throw new InvalidInputException("Goal needs a name.");
        if (Double.isNaN(target) || target <= 0 || target >= 1_000_000) throw new InvalidAmountException(target);
        if (saved < 0) throw new InvalidAmountException(saved);
        this.id = id;
        this.name = name.trim();
        this.emoji = emoji == null || emoji.isEmpty() ? "🎯" : emoji;
        this.target = target;
        this.saved = saved;
        this.deadline = deadline == null || deadline.isEmpty() ? "" : Transaction.validDate(deadline);
    }

    public void deposit(double amount) throws InvalidAmountException {
        if (amount <= 0 || Double.isNaN(amount)) throw new InvalidAmountException(amount);
        saved = Math.round((saved + amount) * 100.0) / 100.0;
    }

    public void withdraw(double amount) throws InvalidAmountException, InsufficientFundsException {
        if (amount <= 0 || Double.isNaN(amount)) throw new InvalidAmountException(amount);
        if (amount > saved + 0.001) throw new InsufficientFundsException(name, saved, amount);
        saved = Math.round((saved - amount) * 100.0) / 100.0;
    }

    public String getId() { return id; }
    public String getName() { return name; }
    public double getTarget() { return target; }
    public double getSaved() { return saved; }
    public String getDeadline() { return deadline; }
    public double progress() { return Math.min(1.0, saved / target); }

    public String toFileLine() {
        return id + "|" + TextFile.esc(name) + "|" + TextFile.esc(emoji) + "|" + target + "|" + saved + "|" + deadline;
    }

    public static SavingsGoal fromFileLine(String line) throws StorageException {
        String[] p = TextFile.split(line);
        if (p.length < 6) throw new StorageException("Corrupted goal line: " + line);
        try { return new SavingsGoal(p[0], p[1], p[2], Double.parseDouble(p[3]), Double.parseDouble(p[4]), p[5]); }
        catch (NumberFormatException | InvalidInputException e) { throw new StorageException("Corrupted goal line: " + line, e); }
    }

    public void writeJson(JB j) {
        long daysLeft = -1;
        double perDay = 0;
        if (!deadline.isEmpty()) {
            daysLeft = java.time.temporal.ChronoUnit.DAYS.between(java.time.LocalDate.now(), java.time.LocalDate.parse(deadline));
            if (daysLeft > 0) perDay = Math.max(0, target - saved) / daysLeft;
        }
        j.o().kv("id", id).kv("name", name).kv("emoji", emoji).kv("target", target).kv("saved", saved)
         .kv("deadline", deadline).kv("progress", progress()).kv("daysLeft", (int) daysLeft).kv("perDayNeeded", perDay).c();
    }
}
