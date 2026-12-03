package pulau;

/**
 * Abstract spending personality. Each subclass scores how well a month's stats match it (polymorphism);
 * the highest score wins. The AI then writes personalised suggestions on top.
 */
public abstract class SpendingPersona {
    public abstract String key();
    public abstract String name();
    public abstract String emoji();
    public abstract String tagline();
    /** 0..1 score of how strongly this month matches the persona. */
    public abstract double match(MonthStats s);
    /** Rule-based tips used if the AI is unavailable. */
    public abstract String[] baseTips();

    /** Every persona in the game, as a plain array. */
    public static SpendingPersona[] all() {
        return new SpendingPersona[] {
            new KancilSaver(), new MamakMuncher(), new ShopeeSquirrel(), new GrabGazelle(),
            new StreamingSloth(), new WeekendPeacock(), new BalancedPenyu()
        };
    }

    public static SpendingPersona classify(MonthStats s) {
        SpendingPersona[] list = all();
        SpendingPersona best = list[list.length - 1];
        double bestScore = -1;
        for (SpendingPersona p : list) {
            double sc = p.match(s);
            if (sc > bestScore) { bestScore = sc; best = p; }
        }
        return best;
    }

    public void writeJson(JB j, MonthStats s) {
        j.o().kv("key", key()).kv("name", name()).kv("emoji", emoji()).kv("tagline", tagline()).kv("score", match(s));
        j.k("baseTips").a();
        for (String t : baseTips()) j.v(t);
        j.e().c();
    }
}

class KancilSaver extends SpendingPersona {
    public String key() { return "kancil"; }
    public String name() { return "Kancil Saver"; }
    public String emoji() { return "🦌"; }
    public String tagline() { return "Small, clever and always one step ahead of broke."; }
    public double match(MonthStats s) { return s.income <= 0 ? 0 : Math.max(0, s.savingsRate()) * 1.6; }
    public String[] baseTips() { return new String[] {
        "Move your surplus into a goal on payday so it can't wander off.",
        "Reward yourself with a small planned treat, saving shouldn't feel like punishment.",
        "Look into ASB or a high-yield savings account for idle cash." }; }
}

class MamakMuncher extends SpendingPersona {
    public String key() { return "mamak"; }
    public String name() { return "Mamak Muncher"; }
    public String emoji() { return "🐯"; }
    public String tagline() { return "Teh tarik is a lifestyle, and the wallet knows it."; }
    public double match(MonthStats s) { return s.share(0) * 1.5; }
    public String[] baseTips() { return new String[] {
        "Cook or tapau from the cafe 2 days a week and see the difference.",
        "Set a weekly food envelope (e.g. RM70) and stop when it's empty.",
        "Swap one bubble tea a week for kopi O, that's ~RM40/month." }; }
}

class ShopeeSquirrel extends SpendingPersona {
    public String key() { return "squirrel"; }
    public String name() { return "Shopee Squirrel"; }
    public String emoji() { return "🐿️"; }
    public String tagline() { return "Collects little parcels like acorns. 9.9, 10.10, 11.11..."; }
    public double match(MonthStats s) { return s.share(2) * 1.6 + s.smallShare() * 0.3; }
    public String[] baseTips() { return new String[] {
        "Leave items in the cart for 48 hours before checking out.",
        "Unsubscribe from flash-sale notifications.",
        "Use the Think Twice tool before any purchase over RM30." }; }
}

class GrabGazelle extends SpendingPersona {
    public String key() { return "gazelle"; }
    public String name() { return "Grab Gazelle"; }
    public String emoji() { return "🦓"; }
    public String tagline() { return "Always on the move, mostly by e-hailing."; }
    public double match(MonthStats s) { return s.share(1) * 1.9; }
    public String[] baseTips() { return new String[] {
        "Get a My50 / student transit pass if you take LRT/MRT/bus often.",
        "Share rides with coursemates going the same way.",
        "Plan errands in one trip instead of several short Grab rides." }; }
}

class StreamingSloth extends SpendingPersona {
    public String key() { return "sloth"; }
    public String name() { return "Streaming Sloth"; }
    public String emoji() { return "🦥"; }
    public String tagline() { return "Cozy, chill, and paying for five apps they use twice."; }
    public double match(MonthStats s) { return s.share(7) * 2.6 + s.share(3) * 0.5; }
    public String[] baseTips() { return new String[] {
        "Rotate subscriptions: keep one streaming app at a time.",
        "Switch to student plans (Spotify, YouTube, Apple Music all have them).",
        "Split a family plan with friends or housemates." }; }
}

class WeekendPeacock extends SpendingPersona {
    public String key() { return "peacock"; }
    public String name() { return "Weekend Peacock"; }
    public String emoji() { return "🦚"; }
    public String tagline() { return "Quiet on weekdays, fabulous (and expensive) on weekends."; }
    public double match(MonthStats s) { return Math.max(0, s.weekendShare() - 0.29) * 2.2; }
    public String[] baseTips() { return new String[] {
        "Set a weekend cap and withdraw it as cash on Friday.",
        "Plan free weekend activities: hiking, night markets, campus events.",
        "Eat before you go out so you don't snack-spend." }; }
}

class BalancedPenyu extends SpendingPersona {
    public String key() { return "penyu"; }
    public String name() { return "Balanced Penyu"; }
    public String emoji() { return "🐢"; }
    public String tagline() { return "Slow, steady, and surprisingly well-balanced."; }
    public double match(MonthStats s) {
        double max = 0;
        for (int i = 0; i < Categories.EXPENSE.length; i++) max = Math.max(max, s.share(i));
        return s.spendCount < 3 ? 0.2 : (1 - max) * 0.9;
    }
    public String[] baseTips() { return new String[] {
        "You're balanced, now automate it: fixed savings on payday.",
        "Build a 3-month emergency fund next.",
        "Try a no-spend challenge one week a month." }; }
}
