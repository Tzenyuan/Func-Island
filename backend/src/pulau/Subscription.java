package pulau;

import java.time.LocalDate;
import java.time.YearMonth;

/** A recurring monthly subscription (Netflix, Spotify...). Auto-records a SubscriptionCharge each month. */
public class Subscription {
    private final String id;
    private String name;
    private double amount;
    private int billingDay;       // 1..28
    private String domain;        // e.g. netflix.com, used for the logo
    private String startMonth;    // yyyy-MM, first month to charge
    private String lastCharged;   // yyyy-MM of the last auto-recorded charge, "" if none
    private boolean active;

    public Subscription(String id, String name, double amount, int billingDay, String domain,
                        String startMonth, String lastCharged, boolean active) throws InvalidInputException {
        if (name == null || name.trim().isEmpty()) throw new InvalidInputException("Subscription needs a name.");
        if (Double.isNaN(amount) || amount <= 0 || amount > 10_000) throw new InvalidAmountException(amount);
        if (billingDay < 1 || billingDay > 28) throw new InvalidInputException("Billing day must be between 1 and 28.");
        this.id = id;
        this.name = name.trim();
        this.amount = Math.round(amount * 100.0) / 100.0;
        this.billingDay = billingDay;
        this.domain = domain == null ? "" : domain.trim().toLowerCase();
        try { YearMonth.parse(startMonth); } catch (RuntimeException e) { throw new InvalidInputException("Bad start month " + startMonth); }
        this.startMonth = startMonth;
        this.lastCharged = lastCharged == null ? "" : lastCharged;
        this.active = active;
    }

    /**
     * Makes sure the Tide Log has exactly one charge for this subscription in every month from its start month
     * up to today, once the billing day has passed. It checks the log itself instead of trusting lastCharged,
     * so a missing charge is always put back. Returns how many charges were created or relinked.
     */
    public int chargeDue(TransactionRepo repo, LocalDate today) throws StorageException {
        if (!active) return 0;
        YearMonth month = YearMonth.parse(startMonth);
        YearMonth now = YearMonth.from(today);
        int changed = 0;
        while (!month.isAfter(now)) {
            LocalDate due = month.atDay(billingDay);
            if (due.isAfter(today)) break;
            SubscriptionCharge c = repo.findCharge(id, name, month.toString());
            if (c == null) {
                try {
                    repo.add(new SubscriptionCharge(repo.newId(), amount, name, due.toString(), id));
                } catch (InvalidInputException e) {
                    throw new StorageException("Could not auto-charge " + name, e);
                }
                changed++;
            } else if (c.getSubId().isEmpty()) {
                c.linkTo(id); // older charge saved before charges remembered their subscription
                repo.save();
                changed++;
            }
            lastCharged = month.toString();
            month = month.plusMonths(1);
        }
        return changed;
    }

    /** After an edit in Harbour, this month's charge (if already made) takes the new name and price. */
    public void syncThisMonth(TransactionRepo repo, LocalDate today) throws StorageException {
        SubscriptionCharge c = repo.findCharge(id, name, YearMonth.from(today).toString());
        if (c == null) return;
        try { c.syncWith(name, amount); } catch (InvalidInputException e) { throw new StorageException("Could not update charge for " + name, e); }
        c.linkTo(id);
        repo.save();
    }

    public LocalDate nextChargeDate(LocalDate today) {
        YearMonth month = lastCharged.isEmpty() ? YearMonth.parse(startMonth) : YearMonth.parse(lastCharged).plusMonths(1);
        LocalDate d = month.atDay(billingDay);
        if (d.isBefore(today)) d = YearMonth.from(today).atDay(billingDay);
        if (d.isBefore(today)) d = d.plusMonths(1);
        return d;
    }

    public void update(String name, double amount, int billingDay, String domain, boolean active) throws InvalidInputException {
        Subscription check = new Subscription(id, name, amount, billingDay, domain, startMonth, lastCharged, active);
        this.name = check.name; this.amount = check.amount; this.billingDay = check.billingDay;
        this.domain = check.domain;
        // resuming a paused subscription: charge again from this month on, never for the months it was paused
        if (!this.active && check.active) {
            String now = YearMonth.now().toString();
            if (now.compareTo(startMonth) > 0) startMonth = now;
        }
        this.active = check.active;
    }

    public String getId() { return id; }
    public String getName() { return name; }
    public double getAmount() { return amount; }
    public boolean isActive() { return active; }
    public int getBillingDay() { return billingDay; }

    public String toFileLine() {
        return id + "|" + TextFile.esc(name) + "|" + amount + "|" + billingDay + "|" + TextFile.esc(domain)
                + "|" + startMonth + "|" + lastCharged + "|" + active;
    }

    public static Subscription fromFileLine(String line) throws StorageException {
        String[] p = TextFile.split(line);
        if (p.length < 8) throw new StorageException("Corrupted subscription line: " + line);
        try {
            return new Subscription(p[0], p[1], Double.parseDouble(p[2]), Integer.parseInt(p[3]), p[4], p[5], p[6],
                    Boolean.parseBoolean(p[7]));
        } catch (NumberFormatException | InvalidInputException e) {
            throw new StorageException("Corrupted subscription line: " + line, e);
        }
    }

    public void writeJson(JB j, LocalDate today) {
        j.o().kv("id", id).kv("name", name).kv("amount", amount).kv("billingDay", billingDay).kv("domain", domain)
         .kv("startMonth", startMonth).kv("lastCharged", lastCharged).kv("active", active)
         .kv("yearly", amount * 12).kv("nextCharge", nextChargeDate(today).toString()).c();
    }
}
