package com.treasurylens.config.app;

import io.github.cdimascio.dotenv.Dotenv;
import io.github.cdimascio.dotenv.DotenvEntry;

import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Loads {@code .env} into system properties before Spring starts so {@code application.yml} placeholders
 * like {@code ${STOCK_API_KEY:}} resolve. Does not override existing env vars or JVM properties.
 */
public final class DotenvLoader {

    private DotenvLoader() {}

    public static void load() {
        String cwd = System.getProperty("user.dir", ".");
        Path[] bases = new Path[] { Path.of(cwd), Path.of(cwd).resolve("backend") };
        for (Path base : bases) {
            Path envFile = base.resolve(".env");
            if (!Files.isRegularFile(envFile)) {
                continue;
            }
            try {
                Dotenv dotenv = Dotenv.configure().directory(base.toString()).ignoreIfMissing().load();
                for (DotenvEntry e : dotenv.entries()) {
                    String key = e.getKey();
                    if (key == null || key.isBlank()) {
                        continue;
                    }
                    if (System.getenv(key) != null) {
                        continue;
                    }
                    if (System.getProperty(key) != null) {
                        continue;
                    }
                    String val = e.getValue() != null ? e.getValue().trim() : "";
                    System.setProperty(key, val);
                }
            } catch (Exception ignored) {
                // optional file; continue without .env
            }
            break;
        }
    }
}
