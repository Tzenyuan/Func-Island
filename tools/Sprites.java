import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.File;

/**
 * Dev tool (not part of the app): turns Canva art on white backgrounds into transparent PNG sprites.
 *   java tools/Sprites.java <in.png> <outDir> <cols> <rows> <name1,name2,...> [maxWidth]
 * 1. flood-fills near-white pixels connected to the image edge and makes them transparent
 * 2. cuts the picture into cols x rows cells, trims each to its content and saves name.png
 */
public class Sprites {
    public static void main(String[] a) throws Exception {
        BufferedImage src = ImageIO.read(new File(a[0]));
        File out = new File(a[1]); out.mkdirs();
        int cols = Integer.parseInt(a[2]), rows = Integer.parseInt(a[3]);
        String[] names = a[4].split(",");
        int maxW = a.length > 5 ? Integer.parseInt(a[5]) : 512;

        int w = src.getWidth(), h = src.getHeight();
        BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) img.setRGB(x, y, src.getRGB(x, y) | 0xFF000000);

        // flood fill from every border pixel through near-white pixels (int[] stack, no collections)
        boolean[] seen = new boolean[w * h];
        int[] stack = new int[w * h];
        int sp = 0;
        for (int x = 0; x < w; x++) { stack[sp++] = x; stack[sp++] = (h - 1) * w + x; }
        for (int y = 0; y < h; y++) { stack[sp++] = y * w; stack[sp++] = y * w + w - 1; }
        while (sp > 0) {
            int p = stack[--sp];
            if (seen[p]) continue;
            int x = p % w, y = p / w;
            int c = img.getRGB(x, y);
            if (!nearWhite(c)) continue;
            seen[p] = true;
            img.setRGB(x, y, 0);
            if (x > 0) stack[sp++] = p - 1;
            if (x < w - 1) stack[sp++] = p + 1;
            if (y > 0) stack[sp++] = p - w;
            if (y < h - 1) stack[sp++] = p + w;
        }
        // soften the edge: pixels next to transparency that are light become half transparent
        for (int y = 1; y < h - 1; y++) for (int x = 1; x < w - 1; x++) {
            int c = img.getRGB(x, y);
            if ((c >>> 24) == 0) continue;
            boolean edge = (img.getRGB(x - 1, y) >>> 24) == 0 || (img.getRGB(x + 1, y) >>> 24) == 0
                        || (img.getRGB(x, y - 1) >>> 24) == 0 || (img.getRGB(x, y + 1) >>> 24) == 0;
            if (edge && lum(c) > 200) img.setRGB(x, y, (c & 0xFFFFFF) | (110 << 24));
        }

        int n = 0;
        for (int r = 0; r < rows; r++) for (int col = 0; col < cols; col++) {
            if (n >= names.length) break;
            int x0 = col * w / cols, x1 = (col + 1) * w / cols, y0 = r * h / rows, y1 = (r + 1) * h / rows;
            int minX = x1, minY = y1, maxX = -1, maxY = -1;
            for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) {
                if ((img.getRGB(x, y) >>> 24) > 40) {
                    if (x < minX) minX = x; if (x > maxX) maxX = x;
                    if (y < minY) minY = y; if (y > maxY) maxY = y;
                }
            }
            if (maxX < 0) { System.out.println("empty cell " + names[n]); n++; continue; }
            BufferedImage cut = img.getSubimage(minX, minY, maxX - minX + 1, maxY - minY + 1);
            if (cut.getWidth() > maxW) {
                int nh = Math.max(1, cut.getHeight() * maxW / cut.getWidth());
                BufferedImage s = new BufferedImage(maxW, nh, BufferedImage.TYPE_INT_ARGB);
                java.awt.Graphics2D g = s.createGraphics();
                g.setRenderingHint(java.awt.RenderingHints.KEY_INTERPOLATION, java.awt.RenderingHints.VALUE_INTERPOLATION_BICUBIC);
                g.drawImage(cut, 0, 0, maxW, nh, null);
                g.dispose();
                cut = s;
            }
            ImageIO.write(cut, "png", new File(out, names[n] + ".png"));
            System.out.println(names[n] + ".png " + cut.getWidth() + "x" + cut.getHeight());
            n++;
        }
    }

    static int lum(int c) { return (((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255)) / 3; }

    static boolean nearWhite(int c) {
        int r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
        return r > 232 && g > 232 && b > 232;
    }
}
