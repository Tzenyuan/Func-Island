package pulau;

/** Stores all transactions in a plain array with a counter, persisted to data/transactions.txt. */
public class TransactionRepo {
    private static final String FILE = "transactions.txt";
    /** Folder of the island this store belongs to. */
    private final String dir;

    public TransactionRepo(String dir) { this.dir = dir; }
    private static final String HEADER = "TYPE|id|amount|category|note|date|source|subId (subscription charges only)";

    private Transaction[] items = new Transaction[64];
    private int count = 0;
    private int nextId = 1;

    public synchronized void load() throws StorageException {
        TextFile.Lines lines = TextFile.read(dir, FILE);
        count = 0;
        int skipped = 0;
        for (int i = 0; i < lines.count; i++) {
            try {
                Transaction t = Transaction.fromFileLine(lines.lines[i]);
                append(t);
                trackId(t.getId());
            } catch (StorageException e) {
                skipped++; // keep loading the rest; corrupted lines are reported, not fatal
                System.err.println("[warn] " + e.getMessage());
            }
        }
        if (skipped > 0) System.err.println("[warn] skipped " + skipped + " corrupted transaction line(s)");
    }

    private void trackId(String id) {
        try {
            int n = Integer.parseInt(id.substring(1));
            if (n >= nextId) nextId = n + 1;
        } catch (RuntimeException ignored) { }
    }

    public synchronized String newId() { return "t" + (nextId++); }

    private void append(Transaction t) {
        if (count == items.length) {
            Transaction[] bigger = new Transaction[items.length * 2];
            for (int i = 0; i < count; i++) bigger[i] = items[i];
            items = bigger;
        }
        items[count++] = t;
    }

    public synchronized void save() throws StorageException {
        String[] lines = new String[count];
        for (int i = 0; i < count; i++) lines[i] = items[i].toFileLine();
        TextFile.write(dir, FILE, HEADER, lines, count);
    }

    public synchronized Transaction add(Transaction t) throws StorageException {
        append(t);
        save();
        return t;
    }

    public synchronized Transaction remove(String id) throws NotFoundException, StorageException {
        for (int i = 0; i < count; i++) {
            if (items[i].getId().equals(id)) {
                Transaction removed = items[i];
                for (int j = i; j < count - 1; j++) items[j] = items[j + 1];
                items[--count] = null;
                save();
                return removed;
            }
        }
        throw new NotFoundException("Transaction", id);
    }

    /** The charge a subscription made in a month, or null. Older charges without a subId are matched by name. */
    public synchronized SubscriptionCharge findCharge(String subId, String name, String month) {
        for (int i = 0; i < count; i++) {
            if (!(items[i] instanceof SubscriptionCharge) || !items[i].month().equals(month)) continue;
            SubscriptionCharge c = (SubscriptionCharge) items[i];
            if (c.getSubId().equals(subId)) return c;
        }
        for (int i = 0; i < count; i++) {
            if (!(items[i] instanceof SubscriptionCharge) || !items[i].month().equals(month)) continue;
            SubscriptionCharge c = (SubscriptionCharge) items[i];
            if (c.getSubId().isEmpty() && c.getNote().equalsIgnoreCase(name)) return c;
        }
        return null;
    }

    /** Removes every charge the given subscription made in a month. Returns how many were removed. */
    public synchronized int removeCharges(String subId, String month) throws StorageException {
        int removed = 0;
        for (int i = count - 1; i >= 0; i--) {
            if (items[i] instanceof SubscriptionCharge && items[i].month().equals(month)
                    && ((SubscriptionCharge) items[i]).getSubId().equals(subId)) {
                for (int j = i; j < count - 1; j++) items[j] = items[j + 1];
                items[--count] = null;
                removed++;
            }
        }
        if (removed > 0) save();
        return removed;
    }

    /** Starts a month from zero: removes its manual expenses and income. Automatic subscription charges and
     *  jar deposits/withdrawals stay, so Harbour and the savings jars still match the log. Returns how many were removed. */
    public synchronized int clearMonth(String month) throws StorageException {
        int removed = 0;
        for (int i = count - 1; i >= 0; i--) {
            Transaction t = items[i];
            if (!t.month().equals(month) || t instanceof SubscriptionCharge || t instanceof SavingsTransfer) continue;
            for (int j = i; j < count - 1; j++) items[j] = items[j + 1];
            items[--count] = null;
            removed++;
        }
        if (removed > 0) save();
        return removed;
    }

    public synchronized void clear() throws StorageException { items = new Transaction[64]; count = 0; nextId = 1; save(); }

    public synchronized int count() { return count; }

    /** Returns a sorted copy (newest first) of transactions for a month ("yyyy-MM"), or all if month is null. */
    public synchronized Transaction[] list(String month) {
        int n = 0;
        for (int i = 0; i < count; i++) if (month == null || items[i].month().equals(month)) n++;
        Transaction[] out = new Transaction[n];
        int k = 0;
        for (int i = 0; i < count; i++) if (month == null || items[i].month().equals(month)) out[k++] = items[i];
        // insertion sort by date desc, then id desc
        for (int i = 1; i < n; i++) {
            Transaction cur = out[i];
            int j = i - 1;
            while (j >= 0 && newer(cur, out[j])) { out[j + 1] = out[j]; j--; }
            out[j + 1] = cur;
        }
        return out;
    }

    private static boolean newer(Transaction a, Transaction b) {
        int c = a.getDate().compareTo(b.getDate());
        if (c != 0) return c > 0;
        return idNum(a.getId()) > idNum(b.getId());
    }

    private static int idNum(String id) {
        try { return Integer.parseInt(id.substring(1)); } catch (RuntimeException e) { return 0; }
    }
}
