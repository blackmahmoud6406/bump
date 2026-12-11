import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class Server {

    static class AnalysisRecord {
        final String time;
        final String motionType;
        final double bumpInputVoltage;
        final double totalPolesOutputVoltage;
        final List<Double> poleVoltages;

        AnalysisRecord(String time, String motionType, double bumpInputVoltage,
                       double totalPolesOutputVoltage, List<Double> poleVoltages) {
            this.time = time;
            this.motionType = motionType;
            this.bumpInputVoltage = bumpInputVoltage;
            this.totalPolesOutputVoltage = totalPolesOutputVoltage;
            this.poleVoltages = poleVoltages;
        }
    }

    private static final List<AnalysisRecord> records = new ArrayList<>();
    private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ofPattern("HH:mm:ss");
    private static final Path WEB_DIR = Paths.get("web");

    public static void main(String[] args) throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress(8080), 0);

        server.createContext("/api/analyze", Server::handleAnalyze);
        server.createContext("/", Server::handleStaticFile);

        server.setExecutor(null);
        System.out.println("Demo server started at http://localhost:8080");
        server.start();
    }

    private static void handleAnalyze(HttpExchange exchange) throws IOException {
        String query = exchange.getRequestURI().getRawQuery();
        double bumpVoltage = parseDouble(query, "voltage", 9.0);
        int polesCount = parseInt(query, "poles", 4);
        double efficiency = parseDouble(query, "efficiency", 0.85);
        String motionType = parseString(query, "motion", "Manual Press");

        if (bumpVoltage < 0) bumpVoltage = 0;
        if (polesCount < 1) polesCount = 1;
        if (polesCount > 10) polesCount = 10;
        if (efficiency < 0) efficiency = 0;
        if (efficiency > 1) efficiency = 1;

        double totalOut = round2(bumpVoltage * efficiency);
        double singlePoleVoltage = round2(totalOut / polesCount);

        List<Double> poleList = new ArrayList<>();
        for (int i = 0; i < polesCount; i++) {
            poleList.add(singlePoleVoltage);
        }

        String now = LocalTime.now().format(TIME_FORMAT);
        AnalysisRecord rec = new AnalysisRecord(
                now, escapeJson(motionType), round2(bumpVoltage), totalOut, poleList
        );
        records.add(rec);

        StringBuilder polesJson = new StringBuilder("[");
        for (int i = 0; i < poleList.size(); i++) {
            if (i > 0) polesJson.append(",");
            polesJson.append(String.format(Locale.US, "%.2f", poleList.get(i)));
        }
        polesJson.append("]");

        String json = String.format(Locale.US,
                "{\"time\":\"%s\",\"motionType\":\"%s\",\"bumpInputVoltage\":%.2f,\"totalPolesOutputVoltage\":%.2f,\"efficiency\":%.2f,\"poleVoltages\":%s}",
                rec.time, rec.motionType, rec.bumpInputVoltage, rec.totalPolesOutputVoltage, efficiency, polesJson.toString()
        );

        sendResponse(exchange, 200, "application/json; charset=UTF-8", json.getBytes(StandardCharsets.UTF_8));
    }

    private static void handleStaticFile(HttpExchange exchange) throws IOException {
        String path = exchange.getRequestURI().getPath();
        if ("/".equals(path)) {
            path = "/index.html";
        }

        Path filePath = WEB_DIR.resolve(path.substring(1)).normalize();
        if (!filePath.startsWith(WEB_DIR) || !Files.exists(filePath) || Files.isDirectory(filePath)) {
            byte[] notFound = "404 Not Found".getBytes(StandardCharsets.UTF_8);
            sendResponse(exchange, 404, "text/plain; charset=UTF-8", notFound);
            return;
        }

        String contentType = detectContentType(filePath.getFileName().toString());
        byte[] bytes = Files.readAllBytes(filePath);
        sendResponse(exchange, 200, contentType, bytes);
    }

    private static String detectContentType(String fileName) {
        if (fileName.endsWith(".html")) return "text/html; charset=UTF-8";
        if (fileName.endsWith(".css")) return "text/css; charset=UTF-8";
        if (fileName.endsWith(".js")) return "application/javascript; charset=UTF-8";
        return "application/octet-stream";
    }

    private static double parseDouble(String query, String key, double fallback) {
        String raw = getParam(query, key);
        if (raw == null) return fallback;
        try {
            return Double.parseDouble(raw);
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private static int parseInt(String query, String key, int fallback) {
        String raw = getParam(query, key);
        if (raw == null) return fallback;
        try {
            return Integer.parseInt(raw);
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private static String parseString(String query, String key, String fallback) {
        String raw = getParam(query, key);
        if (raw == null || raw.isBlank()) return fallback;
        return raw.replace('+', ' ');
    }

    private static String getParam(String query, String key) {
        if (query == null || query.isEmpty()) return null;
        for (String pair : query.split("&")) {
            String[] kv = pair.split("=", 2);
            if (kv.length == 2 && kv[0].equals(key)) {
                return kv[1];
            }
        }
        return null;
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    private static String escapeJson(String s) {
        return s.replace("\"", "\\\"");
    }

    private static void sendResponse(HttpExchange exchange, int status, String contentType, byte[] body) throws IOException {
        exchange.getResponseHeaders().add("Content-Type", contentType);
        exchange.sendResponseHeaders(status, body.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(body);
        }
    }
}
