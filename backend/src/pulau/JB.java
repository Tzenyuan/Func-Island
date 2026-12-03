package pulau;

/**
 * Tiny fluent JSON builder. Tracks whether a comma is needed at each nesting level with a plain boolean array.
 * Usage: new JB().o().k("a").v(1).k("list").a().v("x").e().c().toString()
 */
public class JB {
    private final StringBuilder sb = new StringBuilder();
    private final boolean[] needComma = new boolean[64];
    private int depth = 0;
    private boolean afterKey = false;

    private void sep() {
        if (afterKey) { afterKey = false; return; }
        if (depth > 0 && needComma[depth]) sb.append(',');
        if (depth > 0) needComma[depth] = true;
    }

    /** open object */
    public JB o() { sep(); sb.append('{'); depth++; needComma[depth] = false; return this; }
    /** close object */
    public JB c() { sb.append('}'); depth--; return this; }
    /** open array */
    public JB a() { sep(); sb.append('['); depth++; needComma[depth] = false; return this; }
    /** end array */
    public JB e() { sb.append(']'); depth--; return this; }

    public JB k(String key) {
        sep();
        quote(key);
        sb.append(':');
        afterKey = true;
        return this;
    }

    public JB v(String s) { sep(); if (s == null) sb.append("null"); else quote(s); return this; }
    public JB v(double d) {
        sep();
        if (Double.isNaN(d) || Double.isInfinite(d)) sb.append('0');
        else if (d == Math.rint(d) && Math.abs(d) < 1e15) sb.append((long) d);
        else sb.append(Math.round(d * 100.0) / 100.0);
        return this;
    }
    public JB v(int i) { sep(); sb.append(i); return this; }
    public JB v(boolean b) { sep(); sb.append(b); return this; }
    /** insert already-serialised JSON */
    public JB raw(String json) { sep(); sb.append(json == null ? "null" : json); return this; }

    /** shortcut key/value helpers */
    public JB kv(String k, String v) { return k(k).v(v); }
    public JB kv(String k, double v) { return k(k).v(v); }
    public JB kv(String k, int v) { return k(k).v(v); }
    public JB kv(String k, boolean v) { return k(k).v(v); }

    private void quote(String s) {
        sb.append('"');
        for (int i = 0; i < s.length(); i++) {
            char ch = s.charAt(i);
            switch (ch) {
                case '"': sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default:
                    if (ch < 0x20) sb.append(String.format("\\u%04x", (int) ch));
                    else sb.append(ch);
            }
        }
        sb.append('"');
    }

    public static String quoteString(String s) { return new JB().v(s).toString(); }

    @Override public String toString() { return sb.toString(); }
}
