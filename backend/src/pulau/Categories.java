package pulau;

/** Fixed category lists (plain arrays) for Malaysian students. */
public class Categories {
    public static final String[] EXPENSE = {
        "Food", "Transport", "Shopping", "Entertainment", "Bills", "Education", "Health", "Subscriptions", "Others"
    };
    public static final String[] INCOME = {
        "Allowance", "PTPTN", "Part-time", "Scholarship", "Family", "Others"
    };
    /** Money moved into a savings goal: counted in cash flow, but not as "spending". */
    public static final String SAVINGS = "Savings";

    public static int expenseIndex(String cat) {
        for (int i = 0; i < EXPENSE.length; i++) if (EXPENSE[i].equals(cat)) return i;
        return -1;
    }

    /** Maps loose user/AI wording to a known expense category. */
    public static String normalizeExpense(String raw) {
        if (raw == null) return "Others";
        String r = raw.trim().toLowerCase();
        if (r.equals("savings") || r.equals("saving")) return SAVINGS;
        for (String c : EXPENSE) if (c.toLowerCase().equals(r)) return c;
        if (contains(r, "food", "makan", "lunch", "dinner", "breakfast", "drink", "mamak", "grocer", "coffee", "boba", "meal", "snack")) return "Food";
        if (contains(r, "transport", "grab", "bus", "lrt", "mrt", "petrol", "fuel", "parking", "toll", "taxi", "train", "travel")) return "Transport";
        if (contains(r, "shop", "cloth", "shopee", "lazada", "fashion", "gadget", "electronic")) return "Shopping";
        if (contains(r, "entertain", "movie", "game", "cinema", "concert", "fun", "karaoke")) return "Entertainment";
        if (contains(r, "bill", "rent", "utilit", "phone", "internet", "electric", "water", "hostel")) return "Bills";
        if (contains(r, "educ", "book", "tuition", "stationer", "course", "fee", "print")) return "Education";
        if (contains(r, "health", "clinic", "medic", "pharm", "gym", "doctor")) return "Health";
        if (contains(r, "subscri", "netflix", "spotify", "stream")) return "Subscriptions";
        return "Others";
    }

    public static String normalizeIncome(String raw) {
        if (raw == null) return "Others";
        String r = raw.trim().toLowerCase();
        for (String c : INCOME) if (c.toLowerCase().equals(r)) return c;
        if (contains(r, "allowance", "elaun", "pocket")) return "Allowance";
        if (contains(r, "ptptn", "loan")) return "PTPTN";
        if (contains(r, "part", "job", "salary", "gig", "freelance", "wage")) return "Part-time";
        if (contains(r, "scholar", "biasiswa", "jpa", "mara", "bursary")) return "Scholarship";
        if (contains(r, "family", "parent", "mum", "mom", "dad", "ang pow", "angpao", "duit raya", "gift")) return "Family";
        return "Others";
    }

    private static boolean contains(String r, String... words) {
        for (String w : words) if (r.contains(w)) return true;
        return false;
    }

    public static String jsonArray(String[] arr) {
        JB j = new JB().a();
        for (String s : arr) j.v(s);
        return j.e().toString();
    }
}
