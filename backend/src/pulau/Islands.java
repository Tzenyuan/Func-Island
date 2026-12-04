package pulau;

import java.io.File;

/**
 * Finds the island (App) that a request belongs to. Plain arrays plus a counter, no Java Collections.
 *
 * Local mode: one island, stored straight in the data folder (your own PC).
 * Online mode: every visitor's browser makes a random island id and sends it with each request,
 * so each visitor gets a private island in data/islands/&lt;id&gt;/ that starts empty (all RM0).
 */
public class Islands {
    /** One loaded island: its id, its data, its AI helper, and when it was last used. */
    private static class Island {
        final String id;
        final App app;
        final AiService ai;
        long lastUsed;

        Island(String id, App app) {
            this.id = id;
            this.app = app;
            this.ai = new AiService(app);
        }
    }

    /** How many visitors' islands stay loaded in memory; older ones are reloaded from their files when needed. */
    private static final int MAX_LOADED = 200;

    private final boolean perVisitor;
    private final IlmuClient ilmu = new IlmuClient(); // one AI client shared by everyone (the key is a server setting)
    private final Island[] loaded = new Island[MAX_LOADED];
    private int count = 0;
    private Island local; // local mode only

    public Islands(boolean perVisitor) {
        this.perVisitor = perVisitor;
    }

    public boolean perVisitor() { return perVisitor; }

    public boolean aiConfigured() { return ilmu.configured(); }

    /** Local mode: loads the single island from the data folder at start-up. */
    public void loadLocal() throws StorageException {
        local = new Island("local", new App(TextFile.dataDir, ilmu));
        local.app.loadAll();
    }

    public App app(String islandId) throws PulauException { return find(islandId).app; }

    public AiService ai(String islandId) throws PulauException { return find(islandId).ai; }

    private synchronized Island find(String islandId) throws PulauException {
        if (!perVisitor) return local;
        if (islandId == null || !islandId.matches("[A-Za-z0-9-]{16,64}"))
            throw new InvalidInputException("Missing or invalid island id. Please reload the page.");

        for (int i = 0; i < count; i++) {
            if (loaded[i].id.equals(islandId)) {
                loaded[i].lastUsed = System.currentTimeMillis();
                return loaded[i];
            }
        }

        // not in memory: load it from its folder (a brand-new visitor simply has no files yet, so everything is 0)
        Island fresh = new Island(islandId, new App(TextFile.dataDir + File.separator + "islands" + File.separator + islandId, ilmu));
        fresh.app.loadAll();
        fresh.lastUsed = System.currentTimeMillis();

        if (count == loaded.length) {
            // memory full: forget the island that was used longest ago (its files stay on disk)
            int oldest = 0;
            for (int i = 1; i < count; i++) if (loaded[i].lastUsed < loaded[oldest].lastUsed) oldest = i;
            loaded[oldest] = fresh;
        } else {
            loaded[count++] = fresh;
        }
        return fresh;
    }
}
