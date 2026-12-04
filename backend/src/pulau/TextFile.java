package pulau;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;

/** File I/O helper: reads/writes UTF-8 text files line by line into plain String arrays. */
public class TextFile {
    /** Root data folder. Each island (one per visitor online, or the single local user) lives in its own folder under it. */
    public static String dataDir = "data";

    public static File file(String folder, String name) {
        return new File(new File(folder), name);
    }

    /** Result of reading a file: lines in a plain array plus a counter. */
    public static class Lines {
        public String[] lines = new String[32];
        public int count = 0;
        void add(String l) {
            if (count == lines.length) {
                String[] bigger = new String[count * 2];
                for (int i = 0; i < count; i++) bigger[i] = lines[i];
                lines = bigger;
            }
            lines[count++] = l;
        }
    }

    public static Lines read(String folder, String name) throws StorageException {
        Lines out = new Lines();
        File f = file(folder, name);
        if (!f.exists()) return out;
        try (BufferedReader br = new BufferedReader(new InputStreamReader(new FileInputStream(f), StandardCharsets.UTF_8))) {
            String line;
            while ((line = br.readLine()) != null) {
                if (line.trim().isEmpty() || line.startsWith("#")) continue;
                out.add(line);
            }
        } catch (IOException e) {
            throw new StorageException("Could not read " + name, e);
        }
        return out;
    }

    /** Writes atomically: write to .tmp then rename, so a crash never leaves a half-written file. */
    public static void write(String folder, String name, String header, String[] lines, int count) throws StorageException {
        File target = file(folder, name);
        File tmp = file(folder, name + ".tmp");
        File parent = target.getParentFile();
        if (parent != null && !parent.exists() && !parent.mkdirs()) throw new StorageException("Could not create folder " + parent);
        try (BufferedWriter bw = new BufferedWriter(new OutputStreamWriter(new FileOutputStream(tmp), StandardCharsets.UTF_8))) {
            if (header != null) { bw.write("# " + header); bw.newLine(); }
            for (int i = 0; i < count; i++) { bw.write(lines[i]); bw.newLine(); }
        } catch (IOException e) {
            throw new StorageException("Could not write " + name, e);
        }
        if (target.exists() && !target.delete()) throw new StorageException("Could not replace " + name);
        if (!tmp.renameTo(target)) throw new StorageException("Could not save " + name);
    }

    /** Escape a field so it can live inside a pipe-delimited line. */
    public static String esc(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace("|", "\\p").replace("\n", "\\n").replace("\r", "");
    }

    public static String unesc(String s) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '\\' && i + 1 < s.length()) {
                char n = s.charAt(++i);
                if (n == 'p') sb.append('|');
                else if (n == 'n') sb.append('\n');
                else sb.append(n);
            } else sb.append(c);
        }
        return sb.toString();
    }

    /** Splits on unescaped '|' into a plain array. */
    public static String[] split(String line) {
        int fields = 1;
        for (int i = 0; i < line.length(); i++) {
            if (line.charAt(i) == '\\') { i++; continue; }
            if (line.charAt(i) == '|') fields++;
        }
        String[] parts = new String[fields];
        int idx = 0, start = 0;
        for (int i = 0; i < line.length(); i++) {
            if (line.charAt(i) == '\\') { i++; continue; }
            if (line.charAt(i) == '|') { parts[idx++] = unesc(line.substring(start, i)); start = i + 1; }
        }
        parts[idx] = unesc(line.substring(start));
        return parts;
    }
}
