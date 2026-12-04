package pulau;

/** The single local user's profile, persisted to data/profile.txt as key|value lines. */
public class Profile {
    private static final String FILE = "profile.txt";
    private static final String[] KEYS = {
        "name", "university", "monthlyIncome", "hourlyWage", "mbti", "moneyType", "moneyTypeDesc", "onboarded", "islandName"
    };
    private final String[] values = new String[KEYS.length];

    private final String dir;

    public Profile(String dir) {
        this.dir = dir;
        for (int i = 0; i < values.length; i++) values[i] = "";
        set("hourlyWage", "8");
        set("islandName", "Func Island");
        set("onboarded", "false");
    }

    private int idx(String key) {
        for (int i = 0; i < KEYS.length; i++) if (KEYS[i].equals(key)) return i;
        return -1;
    }

    public synchronized String get(String key) { int i = idx(key); return i < 0 ? "" : values[i]; }

    public synchronized double getNum(String key, double def) {
        try { return Double.parseDouble(get(key)); } catch (NumberFormatException e) { return def; }
    }

    private void set(String key, String value) { int i = idx(key); if (i >= 0) values[i] = value == null ? "" : value.trim(); }

    /** Applies the known fields present in a JSON body, validating them. */
    public synchronized void update(Json body) throws InvalidInputException, StorageException {
        if (body.has("monthlyIncome")) {
            double inc = body.num("monthlyIncome", -1);
            if (inc < 0 || inc >= 1_000_000) throw new InvalidAmountException(inc);
        }
        if (body.has("hourlyWage")) {
            double w = body.num("hourlyWage", -1);
            if (w <= 0 || w > 10_000) throw new InvalidAmountException(w);
        }
        if (body.has("mbti")) {
            String m = body.str("mbti", "").toUpperCase();
            if (!m.isEmpty() && !m.matches("[EI][SN][TF][JP]")) throw new InvalidInputException("MBTI must look like INFP, ESTJ...");
        }
        for (String k : KEYS) {
            if (body.has(k)) {
                String v = body.str(k, "");
                if (k.equals("mbti")) v = v.toUpperCase();
                set(k, v);
            }
        }
        save();
    }

    public synchronized void load() throws StorageException {
        TextFile.Lines lines = TextFile.read(dir, FILE);
        for (int i = 0; i < lines.count; i++) {
            String[] p = TextFile.split(lines.lines[i]);
            if (p.length >= 2) set(p[0], p[1]);
        }
    }

    public synchronized void save() throws StorageException {
        String[] lines = new String[KEYS.length];
        for (int i = 0; i < KEYS.length; i++) lines[i] = KEYS[i] + "|" + TextFile.esc(values[i]);
        TextFile.write(dir, FILE, "key|value", lines, KEYS.length);
    }

    public synchronized void reset() throws StorageException {
        for (int i = 0; i < values.length; i++) values[i] = "";
        set("hourlyWage", "8");
        set("islandName", "Func Island");
        set("onboarded", "false");
        save();
    }

    public synchronized String toJson() {
        JB j = new JB().o();
        for (int i = 0; i < KEYS.length; i++) {
            if (KEYS[i].equals("monthlyIncome") || KEYS[i].equals("hourlyWage")) j.kv(KEYS[i], getNum(KEYS[i], 0));
            else if (KEYS[i].equals("onboarded")) j.kv(KEYS[i], "true".equals(values[i]));
            else j.kv(KEYS[i], values[i]);
        }
        return j.c().toString();
    }

    /** Short description fed to the AI so its advice is personal. */
    public synchronized String summaryForAi() {
        return "Name: " + get("name") + "; University: " + get("university") + "; expected monthly income RM"
                + get("monthlyIncome") + "; part-time hourly wage RM" + get("hourlyWage")
                + "; MBTI: " + (get("mbti").isEmpty() ? "unknown" : get("mbti"))
                + "; money personality: " + (get("moneyType").isEmpty() ? "unknown" : get("moneyType"));
    }
}
