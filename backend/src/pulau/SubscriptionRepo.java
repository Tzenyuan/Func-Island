package pulau;

import java.time.LocalDate;

/** Plain-array store of subscriptions, persisted to data/subscriptions.txt. */
public class SubscriptionRepo {
    private static final String FILE = "subscriptions.txt";
    /** Folder of the island this store belongs to. */
    private final String dir;

    public SubscriptionRepo(String dir) { this.dir = dir; }
    private Subscription[] subs = new Subscription[16];
    private int count = 0;
    private int nextId = 1;

    public synchronized void load() throws StorageException {
        TextFile.Lines lines = TextFile.read(dir, FILE);
        count = 0;
        for (int i = 0; i < lines.count; i++) {
            try {
                Subscription s = Subscription.fromFileLine(lines.lines[i]);
                append(s);
                int n = Integer.parseInt(s.getId().substring(1));
                if (n >= nextId) nextId = n + 1;
            } catch (StorageException | RuntimeException e) {
                System.err.println("[warn] " + e.getMessage());
            }
        }
    }

    public synchronized String newId() { return "s" + (nextId++); }

    private void append(Subscription s) {
        if (count == subs.length) {
            Subscription[] bigger = new Subscription[subs.length * 2];
            for (int i = 0; i < count; i++) bigger[i] = subs[i];
            subs = bigger;
        }
        subs[count++] = s;
    }

    public synchronized void save() throws StorageException {
        String[] lines = new String[count];
        for (int i = 0; i < count; i++) lines[i] = subs[i].toFileLine();
        TextFile.write(dir, FILE, "id|name|amount|billingDay|domain|startMonth|lastCharged|active", lines, count);
    }

    public synchronized Subscription add(Subscription s) throws StorageException { append(s); save(); return s; }

    public synchronized Subscription find(String id) throws NotFoundException {
        for (int i = 0; i < count; i++) if (subs[i].getId().equals(id)) return subs[i];
        throw new NotFoundException("Subscription", id);
    }

    public synchronized void remove(String id) throws NotFoundException, StorageException {
        for (int i = 0; i < count; i++) {
            if (subs[i].getId().equals(id)) {
                for (int j = i; j < count - 1; j++) subs[j] = subs[j + 1];
                subs[--count] = null;
                save();
                return;
            }
        }
        throw new NotFoundException("Subscription", id);
    }

    public synchronized void clear() throws StorageException { subs = new Subscription[16]; count = 0; nextId = 1; save(); }

    /** Auto-records every due monthly charge. Called on startup and whenever data is requested. */
    public synchronized int processDue(TransactionRepo repo) throws StorageException {
        int created = 0;
        LocalDate today = LocalDate.now();
        for (int i = 0; i < count; i++) created += subs[i].chargeDue(repo, today);
        if (created > 0) save();
        return created;
    }

    public synchronized Subscription[] all() {
        Subscription[] out = new Subscription[count];
        for (int i = 0; i < count; i++) out[i] = subs[i];
        return out;
    }

    public synchronized double monthlyTotal() {
        double t = 0;
        for (int i = 0; i < count; i++) if (subs[i].isActive()) t += subs[i].getAmount();
        return t;
    }
}
