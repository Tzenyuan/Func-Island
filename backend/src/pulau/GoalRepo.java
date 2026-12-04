package pulau;

/** Plain-array store of savings goals, persisted to data/goals.txt. */
public class GoalRepo {
    private static final String FILE = "goals.txt";
    /** Folder of the island this store belongs to. */
    private final String dir;

    public GoalRepo(String dir) { this.dir = dir; }
    private SavingsGoal[] goals = new SavingsGoal[16];
    private int count = 0;
    private int nextId = 1;

    public synchronized void load() throws StorageException {
        TextFile.Lines lines = TextFile.read(dir, FILE);
        count = 0;
        for (int i = 0; i < lines.count; i++) {
            try {
                SavingsGoal g = SavingsGoal.fromFileLine(lines.lines[i]);
                append(g);
                int n = Integer.parseInt(g.getId().substring(1));
                if (n >= nextId) nextId = n + 1;
            } catch (StorageException | RuntimeException e) {
                System.err.println("[warn] " + e.getMessage());
            }
        }
    }

    public synchronized String newId() { return "g" + (nextId++); }

    private void append(SavingsGoal g) {
        if (count == goals.length) {
            SavingsGoal[] bigger = new SavingsGoal[goals.length * 2];
            for (int i = 0; i < count; i++) bigger[i] = goals[i];
            goals = bigger;
        }
        goals[count++] = g;
    }

    public synchronized void save() throws StorageException {
        String[] lines = new String[count];
        for (int i = 0; i < count; i++) lines[i] = goals[i].toFileLine();
        TextFile.write(dir, FILE, "id|name|emoji|target|saved|deadline", lines, count);
    }

    public synchronized SavingsGoal add(SavingsGoal g) throws StorageException { append(g); save(); return g; }

    public synchronized SavingsGoal find(String id) throws NotFoundException {
        for (int i = 0; i < count; i++) if (goals[i].getId().equals(id)) return goals[i];
        throw new NotFoundException("Goal", id);
    }

    /** Finds by id or (case-insensitive) partial name; used by the AI chat. */
    public synchronized SavingsGoal findLoose(String idOrName) throws NotFoundException {
        if (idOrName == null) throw new NotFoundException("Goal", "(none)");
        for (int i = 0; i < count; i++) if (goals[i].getId().equals(idOrName)) return goals[i];
        String q = idOrName.toLowerCase();
        for (int i = 0; i < count; i++) if (goals[i].getName().toLowerCase().contains(q)) return goals[i];
        throw new NotFoundException("Goal", idOrName);
    }

    public synchronized void remove(String id) throws NotFoundException, StorageException {
        for (int i = 0; i < count; i++) {
            if (goals[i].getId().equals(id)) {
                for (int j = i; j < count - 1; j++) goals[j] = goals[j + 1];
                goals[--count] = null;
                save();
                return;
            }
        }
        throw new NotFoundException("Goal", id);
    }

    public synchronized void clear() throws StorageException { goals = new SavingsGoal[16]; count = 0; nextId = 1; save(); }

    public synchronized SavingsGoal[] all() {
        SavingsGoal[] out = new SavingsGoal[count];
        for (int i = 0; i < count; i++) out[i] = goals[i];
        return out;
    }

    public synchronized double totalSaved() {
        double s = 0;
        for (int i = 0; i < count; i++) s += goals[i].getSaved();
        return s;
    }
}
