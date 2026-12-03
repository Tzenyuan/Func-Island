package pulau;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

/**
 * Talks to the ILMU AI API (OpenAI-compatible, https://docs.ilmu.ai).
 * The API key is read from the ILMUCODE_API_KEY environment variable and never sent to the browser.
 */
public class IlmuClient {
    public static final String BASE_URL = "https://api.ilmu.ai/v1";
    public static final String TEXT_MODEL = "ilmu-glm-5.3-flash";
    public static final String SMART_MODEL = "ilmu-glm-5.3";
    public static final String VISION_MODEL = "ilmu-vision-v1.3";

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build();
    private final String apiKey;

    public IlmuClient() {
        String k = System.getenv("ILMUCODE_API_KEY");
        apiKey = k == null ? "" : k.trim();
    }

    public boolean configured() { return !apiKey.isEmpty(); }

    /** Sends a system + user prompt and returns the assistant's text. */
    public String chat(String model, String system, String user, double temperature) throws AiServiceException {
        JB body = new JB().o().kv("model", model).kv("temperature", temperature).k("messages").a();
        body.o().kv("role", "system").kv("content", system).c();
        body.o().kv("role", "user").kv("content", user).c();
        body.e().c();
        return send(body.toString(), 90);
    }

    /** Same as chat() but with prior conversation turns (roles[] and contents[] are parallel arrays). */
    public String chatWithHistory(String model, String system, String[] roles, String[] contents, int count, String user)
            throws AiServiceException {
        JB body = new JB().o().kv("model", model).kv("temperature", 0.3).k("messages").a();
        body.o().kv("role", "system").kv("content", system).c();
        for (int i = 0; i < count; i++) body.o().kv("role", roles[i]).kv("content", contents[i]).c();
        body.o().kv("role", "user").kv("content", user).c();
        body.e().c();
        return send(body.toString(), 90);
    }

    /** Sends an image (as a data URL) with an instruction to the vision model. */
    public String vision(String prompt, String dataUrl) throws AiServiceException {
        JB body = new JB().o().kv("model", VISION_MODEL).kv("temperature", 0.1).k("messages").a();
        body.o().kv("role", "user").k("content").a();
        body.o().kv("type", "text").kv("text", prompt).c();
        body.o().kv("type", "image_url").k("image_url").o().kv("url", dataUrl).c().c();
        body.e().c();
        body.e().c();
        return send(body.toString(), 120);
    }

    private String send(String json, int timeoutSec) throws AiServiceException {
        if (!configured()) {
            throw new AiServiceException("ILMU API key missing. Set the ILMUCODE_API_KEY environment variable and restart the server.");
        }
        HttpRequest req = HttpRequest.newBuilder(URI.create(BASE_URL + "/chat/completions"))
                .timeout(Duration.ofSeconds(timeoutSec))
                .header("Authorization", "Bearer " + apiKey)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                .build();
        HttpResponse<String> res;
        try {
            res = http.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        } catch (java.io.IOException e) {
            throw new AiServiceException("Could not reach ILMU AI: " + e.getMessage(), e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new AiServiceException("ILMU AI request interrupted.", e);
        }
        if (res.statusCode() == 401) throw new AiServiceException("ILMU AI rejected the API key (401). Check ILMUCODE_API_KEY.");
        if (res.statusCode() == 402) throw new AiServiceException("ILMU AI balance is empty (402). Top up in the ILMU console.");
        if (res.statusCode() == 429) throw new AiServiceException("ILMU AI rate limit reached (429). Try again in a moment.");
        if (res.statusCode() >= 300) {
            String b = res.body();
            throw new AiServiceException("ILMU AI error " + res.statusCode() + ": " + (b.length() > 300 ? b.substring(0, 300) : b));
        }
        try {
            Json root = Json.parse(res.body());
            Json choices = root.get("choices");
            if (choices == null || choices.size() == 0) throw new AiServiceException("ILMU AI returned no choices.");
            Json msg = choices.at(0).get("message");
            String content = msg == null ? null : msg.str("content", null);
            if (content == null || content.trim().isEmpty()) throw new AiServiceException("ILMU AI returned an empty answer.");
            return stripThinking(content.trim());
        } catch (InvalidInputException e) {
            throw new AiServiceException("Could not read ILMU AI response.", e);
        }
    }

    /** Some reasoning models wrap thoughts in <think>...</think>; drop them. */
    private static String stripThinking(String s) {
        int end = s.indexOf("</think>");
        if (s.startsWith("<think>") && end >= 0) return s.substring(end + 8).trim();
        return s;
    }

    /** Convenience: ask for JSON and parse it loosely (tolerates ``` fences). Retries once on unparsable output. */
    public Json chatJson(String model, String system, String user) throws AiServiceException {
        String reply = chat(model, system, user, 0.2);
        try {
            return Json.parseLoose(reply);
        } catch (InvalidInputException first) {
            String retry = chat(model, system + "\nIMPORTANT: Output ONLY valid minified JSON. No markdown, no commentary.", user, 0.0);
            try { return Json.parseLoose(retry); }
            catch (InvalidInputException e) { throw new AiServiceException("ILMU AI did not return valid JSON."); }
        }
    }
}
