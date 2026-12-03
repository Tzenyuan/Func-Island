package pulau;

/**
 * Minimal JSON parser. Objects and arrays are stored in plain arrays with a counter
 * (no java.util collections), as required by the project rules.
 */
public class Json {
    public static final int NULL = 0, BOOL = 1, NUM = 2, STR = 3, ARR = 4, OBJ = 5;

    public int type;
    public boolean bool;
    public double num;
    public String str;

    private String[] keys = new String[4];
    private Json[] values = new Json[4];
    private int count = 0;

    private Json(int type) { this.type = type; }

    // ---------- accessors ----------
    public int size() { return count; }

    public Json at(int i) { return (i >= 0 && i < count) ? values[i] : null; }

    public String keyAt(int i) { return (i >= 0 && i < count) ? keys[i] : null; }

    public Json get(String key) {
        if (type != OBJ) return null;
        for (int i = 0; i < count; i++) if (keys[i].equals(key)) return values[i];
        return null;
    }

    public boolean has(String key) {
        Json v = get(key);
        return v != null && v.type != NULL;
    }

    public String str(String key, String def) {
        Json v = get(key);
        if (v == null || v.type == NULL) return def;
        if (v.type == STR) return v.str;
        if (v.type == NUM) return formatNum(v.num);
        if (v.type == BOOL) return String.valueOf(v.bool);
        return def;
    }

    public double num(String key, double def) {
        Json v = get(key);
        if (v == null) return def;
        if (v.type == NUM) return v.num;
        if (v.type == STR) {
            try { return Double.parseDouble(v.str.replace("RM", "").replace(",", "").trim()); }
            catch (NumberFormatException e) { return def; }
        }
        return def;
    }

    public boolean bool(String key, boolean def) {
        Json v = get(key);
        if (v == null) return def;
        if (v.type == BOOL) return v.bool;
        if (v.type == STR) return v.str.equalsIgnoreCase("true");
        return def;
    }

    private static String formatNum(double d) {
        if (d == Math.rint(d) && Math.abs(d) < 1e15) return String.valueOf((long) d);
        return String.valueOf(d);
    }

    private void add(String key, Json value) {
        if (count == values.length) {
            String[] nk = new String[count * 2];
            Json[] nv = new Json[count * 2];
            for (int i = 0; i < count; i++) { nk[i] = keys[i]; nv[i] = values[i]; }
            keys = nk; values = nv;
        }
        keys[count] = key;
        values[count] = value;
        count++;
    }

    // ---------- parsing ----------
    public static Json parse(String text) throws InvalidInputException {
        if (text == null || text.trim().isEmpty()) throw new InvalidInputException("Request body is empty.");
        Parser p = new Parser(text);
        Json result = p.value();
        p.ws();
        if (p.pos != text.length()) throw new InvalidInputException("Unexpected trailing characters in JSON.");
        return result;
    }

    /** Finds the first {...} block in an AI reply (which may contain ``` fences or chatter) and parses it. */
    public static Json parseLoose(String text) throws InvalidInputException {
        if (text == null) throw new InvalidInputException("Empty AI reply.");
        int start = text.indexOf('{');
        int end = text.lastIndexOf('}');
        if (start < 0 || end <= start) throw new InvalidInputException("AI reply did not contain JSON.");
        return parse(text.substring(start, end + 1));
    }

    private static class Parser {
        final String s;
        int pos = 0;
        Parser(String s) { this.s = s; }

        void ws() { while (pos < s.length() && Character.isWhitespace(s.charAt(pos))) pos++; }

        Json value() throws InvalidInputException {
            ws();
            if (pos >= s.length()) throw new InvalidInputException("Unexpected end of JSON.");
            char c = s.charAt(pos);
            if (c == '{') return object();
            if (c == '[') return array();
            if (c == '"') { Json j = new Json(STR); j.str = string(); return j; }
            if (s.startsWith("true", pos)) { pos += 4; Json j = new Json(BOOL); j.bool = true; return j; }
            if (s.startsWith("false", pos)) { pos += 5; Json j = new Json(BOOL); j.bool = false; return j; }
            if (s.startsWith("null", pos)) { pos += 4; return new Json(NULL); }
            return number();
        }

        Json object() throws InvalidInputException {
            Json obj = new Json(OBJ);
            pos++; ws();
            if (pos < s.length() && s.charAt(pos) == '}') { pos++; return obj; }
            while (true) {
                ws();
                if (pos >= s.length() || s.charAt(pos) != '"') throw new InvalidInputException("Expected key in JSON object.");
                String key = string();
                ws();
                if (pos >= s.length() || s.charAt(pos) != ':') throw new InvalidInputException("Expected ':' in JSON object.");
                pos++;
                obj.add(key, value());
                ws();
                if (pos >= s.length()) throw new InvalidInputException("Unterminated JSON object.");
                char c = s.charAt(pos++);
                if (c == '}') return obj;
                if (c != ',') throw new InvalidInputException("Expected ',' or '}' in JSON object.");
            }
        }

        Json array() throws InvalidInputException {
            Json arr = new Json(ARR);
            pos++; ws();
            if (pos < s.length() && s.charAt(pos) == ']') { pos++; return arr; }
            while (true) {
                arr.add(null, value());
                ws();
                if (pos >= s.length()) throw new InvalidInputException("Unterminated JSON array.");
                char c = s.charAt(pos++);
                if (c == ']') return arr;
                if (c != ',') throw new InvalidInputException("Expected ',' or ']' in JSON array.");
            }
        }

        String string() throws InvalidInputException {
            pos++; // opening quote
            StringBuilder sb = new StringBuilder();
            while (pos < s.length()) {
                char c = s.charAt(pos++);
                if (c == '"') return sb.toString();
                if (c == '\\') {
                    if (pos >= s.length()) break;
                    char e = s.charAt(pos++);
                    switch (e) {
                        case 'n': sb.append('\n'); break;
                        case 't': sb.append('\t'); break;
                        case 'r': sb.append('\r'); break;
                        case 'b': sb.append('\b'); break;
                        case 'f': sb.append('\f'); break;
                        case 'u':
                            if (pos + 4 > s.length()) throw new InvalidInputException("Bad unicode escape.");
                            sb.append((char) Integer.parseInt(s.substring(pos, pos + 4), 16));
                            pos += 4;
                            break;
                        default: sb.append(e);
                    }
                } else sb.append(c);
            }
            throw new InvalidInputException("Unterminated JSON string.");
        }

        Json number() throws InvalidInputException {
            int start = pos;
            while (pos < s.length() && "+-0123456789.eE".indexOf(s.charAt(pos)) >= 0) pos++;
            if (start == pos) throw new InvalidInputException("Unexpected character '" + s.charAt(pos) + "' in JSON.");
            Json j = new Json(NUM);
            try { j.num = Double.parseDouble(s.substring(start, pos)); }
            catch (NumberFormatException e) { throw new InvalidInputException("Bad number in JSON."); }
            return j;
        }
    }
}
