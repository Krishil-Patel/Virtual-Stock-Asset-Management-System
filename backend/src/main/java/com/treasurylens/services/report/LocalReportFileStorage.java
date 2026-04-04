package com.treasurylens.services.report;

import com.treasurylens.config.report.ReportProperties;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

public class LocalReportFileStorage implements ReportFileStorage {

    private final ReportProperties properties;

    public LocalReportFileStorage(ReportProperties properties) {
        this.properties = properties;
    }

    @Override
    public String save(long userId, long reportId, String extension, byte[] content) {
        String ext = extension.startsWith(".") ? extension.substring(1) : extension;
        String key = userId + "/" + reportId + "." + ext;
        Path base = Path.of(properties.getStorageDir()).toAbsolutePath().normalize();
        Path target = base.resolve(key).normalize();
        if (!target.startsWith(base)) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Invalid storage path");
        }
        try {
            Files.createDirectories(target.getParent());
            Files.write(target, content);
        } catch (IOException e) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR, "Failed to write report file", e);
        }
        return key;
    }

    @Override
    public byte[] load(String storageKey) {
        Path base = Path.of(properties.getStorageDir()).toAbsolutePath().normalize();
        Path target = base.resolve(storageKey).normalize();
        if (!target.startsWith(base)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid storage key");
        }
        if (!Files.isRegularFile(target)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Report file not found");
        }
        try {
            return Files.readAllBytes(target);
        } catch (IOException e) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR, "Failed to read report file", e);
        }
    }
}
