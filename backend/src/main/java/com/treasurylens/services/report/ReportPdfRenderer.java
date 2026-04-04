package com.treasurylens.services.report;

import com.lowagie.text.Chunk;
import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.treasurylens.entities.asset.Asset;
import com.treasurylens.entities.ledger.LedgerTransaction;
import com.treasurylens.entities.portfolio.Portfolio;
import com.treasurylens.enums.report.ReportType;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Builds a styled portfolio export PDF (OpenPDF). Renders markdown-like AI text as real typography.
 */
public final class ReportPdfRenderer {

    private static final Color NAVY = new Color(18, 42, 68);
    private static final Color NAVY_MUTED = new Color(44, 82, 130);
    private static final Color RULE = new Color(226, 232, 240);
    private static final Color TEXT_MUTED = new Color(71, 85, 105);

    private static final DateTimeFormatter PERIOD_FMT =
            DateTimeFormatter.ofPattern("MMMM d, yyyy", Locale.US).withZone(ZoneOffset.UTC);
    private static final DateTimeFormatter GENERATED_FMT =
            DateTimeFormatter.ofPattern("MMMM d, yyyy 'at' HH:mm 'UTC'", Locale.US).withZone(ZoneOffset.UTC);

    private static final Pattern MD_HEADER = Pattern.compile("^#{1,6}\\s+(.+)$");
    private static final Pattern BOLD_ONLY_LINE = Pattern.compile("^\\*\\*(.+)\\*\\*$");

    private ReportPdfRenderer() {}

    public static byte[] render(
            ReportType type,
            Instant start,
            Instant end,
            List<LedgerTransaction> txs,
            String aiSummaryRaw,
            String footerDisclaimer) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 48, 48, 48, 56);
            PdfWriter.getInstance(doc, out);
            doc.addTitle("TreasuryLens — " + reportTypeLabel(type));
            doc.addCreator("TreasuryLens");

            Font brandWhite = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 22, Color.WHITE);
            Font subtitleWhite = FontFactory.getFont(FontFactory.HELVETICA, 11, Color.WHITE);
            Font titleMeta = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 14, NAVY);
            Font label = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, TEXT_MUTED);
            Font value = FontFactory.getFont(FontFactory.HELVETICA, 10, Color.BLACK);
            Font body = FontFactory.getFont(FontFactory.HELVETICA, 10, Color.BLACK);
            Font bodyBold = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, Color.BLACK);
            Font sectionTitle = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, NAVY);
            Font smallItalic = FontFactory.getFont(FontFactory.HELVETICA_OBLIQUE, 8, TEXT_MUTED);
            Font tableHead = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8, Color.WHITE);
            Font tableCell = FontFactory.getFont(FontFactory.HELVETICA, 8, Color.BLACK);

            doc.open();

            addHeaderBand(doc, type, brandWhite, subtitleWhite);
            addHorizontalRule(doc);

            doc.add(spacedParagraph("Report overview", titleMeta, 0, 10));
            doc.add(metaRow("Reporting period", PERIOD_FMT.format(start) + " — " + PERIOD_FMT.format(end), label, value));
            doc.add(metaRow("Transactions in period", String.valueOf(txs.size()), label, value));
            doc.add(metaRow("Generated", GENERATED_FMT.format(Instant.now()), label, value));

            doc.add(spacedParagraph(" ", body, 0, 6));

            String narrative = stripTrailingDisclaimer(aiSummaryRaw, footerDisclaimer);
            if (narrative != null && !narrative.isBlank()) {
                doc.add(spacedParagraph("Executive commentary", sectionTitle, 14, 6));
                addNarrativeBlocks(doc, narrative, body, bodyBold, sectionTitle);
            }

            if (footerDisclaimer != null && !footerDisclaimer.isBlank()) {
                PdfPTable foot = new PdfPTable(1);
                foot.setWidthPercentage(100);
                foot.setSpacingBefore(16);
                PdfPCell fc = new PdfPCell();
                fc.setBorder(Rectangle.TOP);
                fc.setBorderColor(RULE);
                fc.setPaddingTop(10);
                fc.setBorderWidthTop(1f);
                fc.addElement(new Paragraph(footerDisclaimer, smallItalic));
                foot.addCell(fc);
                doc.add(foot);
            }

            if (!txs.isEmpty()) {
                doc.add(spacedParagraph("Transaction detail", sectionTitle, 20, 8));
                doc.add(buildTransactionTable(txs, tableHead, tableCell, NAVY_MUTED));
            }

            doc.close();
            return out.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to build PDF", e);
        }
    }

    private static void addHeaderBand(Document doc, ReportType type, Font brandFont, Font subtitleFont)
            throws com.lowagie.text.DocumentException {
        PdfPTable band = new PdfPTable(1);
        band.setWidthPercentage(100);
        PdfPCell cell = new PdfPCell();
        cell.setBorder(Rectangle.NO_BORDER);
        cell.setBackgroundColor(NAVY);
        cell.setPadding(22);
        cell.setMinimumHeight(72);
        Paragraph p1 = new Paragraph("TreasuryLens", brandFont);
        p1.setSpacingAfter(4);
        cell.addElement(p1);
        cell.addElement(new Paragraph("Confidential portfolio report · " + reportTypeLabel(type), subtitleFont));
        band.addCell(cell);
        doc.add(band);
    }

    private static void addHorizontalRule(Document doc) throws com.lowagie.text.DocumentException {
        PdfPTable line = new PdfPTable(1);
        line.setWidthPercentage(100);
        PdfPCell c = new PdfPCell();
        c.setFixedHeight(3);
        c.setBorder(Rectangle.NO_BORDER);
        c.setBackgroundColor(NAVY_MUTED);
        line.addCell(c);
        line.setSpacingAfter(14);
        doc.add(line);
    }

    private static Paragraph spacedParagraph(String text, Font font, float spaceBefore, float spaceAfter) {
        Paragraph p = new Paragraph(text, font);
        p.setSpacingBefore(spaceBefore);
        p.setSpacingAfter(spaceAfter);
        return p;
    }

    private static Paragraph metaRow(String k, String v, Font labelFont, Font valueFont) {
        Paragraph p = new Paragraph();
        p.setSpacingAfter(4);
        Chunk lc = new Chunk(k.toUpperCase(Locale.US) + "  ", labelFont);
        Chunk vc = new Chunk(v, valueFont);
        p.add(lc);
        p.add(vc);
        return p;
    }

    private static String reportTypeLabel(ReportType type) {
        return switch (type) {
            case DAILY -> "Daily portfolio report";
            case WEEKLY -> "Weekly portfolio report";
            case CUSTOM -> "Custom period report";
        };
    }

    static String stripTrailingDisclaimer(String text, String disclaimer) {
        if (text == null || text.isBlank()) {
            return text;
        }
        if (disclaimer == null || disclaimer.isBlank()) {
            return text.trim();
        }
        String t = text.trim();
        String d = disclaimer.trim();
        while (true) {
            String s = t.replaceAll("\\s+$", "");
            if (s.endsWith(d)) {
                t = s.substring(0, s.length() - d.length()).trim();
                continue;
            }
            if (s.endsWith(d + ".")) {
                t = s.substring(0, s.length() - d.length() - 1).trim();
                continue;
            }
            break;
        }
        return t.isEmpty() ? null : t;
    }

    private static void addNarrativeBlocks(Document doc, String markdownish, Font normal, Font bold, Font sectionFont)
            throws com.lowagie.text.DocumentException {
        String[] blocks = markdownish.split("\\R\\R+");
        for (String block : blocks) {
            String b = block.trim();
            if (b.isEmpty()) {
                continue;
            }
            String[] lines = b.split("\\R");
            if (lines.length == 1) {
                addSingleNarrativeLine(doc, lines[0].trim(), normal, bold, sectionFont);
            } else {
                boolean allBullets = true;
                for (String line : lines) {
                    String t = line.trim();
                    if (!t.isEmpty() && !isBulletLine(t)) {
                        allBullets = false;
                        break;
                    }
                }
                if (allBullets) {
                    for (String line : lines) {
                        String t = line.trim();
                        if (!t.isEmpty()) {
                            doc.add(bulletParagraph(stripBulletPrefix(t), normal, bold));
                        }
                    }
                    doc.add(spacedParagraph(" ", normal, 0, 4));
                } else {
                    for (String line : lines) {
                        addSingleNarrativeLine(doc, line.trim(), normal, bold, sectionFont);
                    }
                }
            }
        }
    }

    private static boolean isBulletLine(String t) {
        return t.startsWith("* ") || t.startsWith("- ") || t.startsWith("• ");
    }

    private static String stripBulletPrefix(String t) {
        if (t.startsWith("* ")) {
            return t.substring(2);
        }
        if (t.startsWith("- ")) {
            return t.substring(2);
        }
        if (t.startsWith("• ")) {
            return t.substring(2);
        }
        return t;
    }

    private static void addSingleNarrativeLine(
            Document doc, String line, Font normal, Font bold, Font sectionFont)
            throws com.lowagie.text.DocumentException {
        if (line.isEmpty()) {
            return;
        }
        Matcher mh = MD_HEADER.matcher(line);
        if (mh.matches()) {
            Paragraph p = new Paragraph(mh.group(1).trim(), sectionFont);
            p.setSpacingBefore(8);
            p.setSpacingAfter(4);
            doc.add(p);
            return;
        }
        Matcher mb = BOLD_ONLY_LINE.matcher(line);
        if (mb.matches()) {
            Paragraph p = new Paragraph(mb.group(1).trim(), sectionFont);
            p.setSpacingBefore(6);
            p.setSpacingAfter(3);
            doc.add(p);
            return;
        }
        if (isBulletLine(line)) {
            doc.add(bulletParagraph(stripBulletPrefix(line), normal, bold));
            return;
        }
        Paragraph p = paragraphWithInlineBold(line, normal, bold);
        p.setSpacingAfter(5);
        doc.add(p);
    }

    private static Paragraph bulletParagraph(String content, Font normal, Font bold) {
        Paragraph p = new Paragraph();
        p.setIndentationLeft(12);
        p.setSpacingAfter(4);
        p.add(new Chunk("•  ", bold));
        addInlineBoldChunks(p, content, normal, bold);
        return p;
    }

    private static Paragraph paragraphWithInlineBold(String line, Font normal, Font bold) {
        Paragraph p = new Paragraph();
        addInlineBoldChunks(p, line, normal, bold);
        return p;
    }

    private static void addInlineBoldChunks(Paragraph p, String line, Font normal, Font bold) {
        String[] parts = line.split("\\*\\*", -1);
        for (int i = 0; i < parts.length; i++) {
            if (parts[i].isEmpty()) {
                continue;
            }
            Font f = (i % 2 == 1) ? bold : normal;
            p.add(new Chunk(parts[i], f));
        }
    }

    private static PdfPTable buildTransactionTable(
            List<LedgerTransaction> txs, Font headFont, Font cellFont, Color headBg) {
        PdfPTable table = new PdfPTable(6);
        table.setWidthPercentage(100);
        try {
            table.setWidths(new float[] {2.2f, 2.4f, 1.2f, 1.4f, 1.2f, 1.6f });
        } catch (Exception ignored) {
            // keep default widths
        }
        String[] headers = {"Date", "Portfolio", "Symbol", "Type", "Qty", "Total"};
        for (String h : headers) {
            PdfPCell c = new PdfPCell(new Phrase(h, headFont));
            c.setBackgroundColor(headBg);
            c.setPadding(7);
            c.setBorderColor(RULE);
            c.setHorizontalAlignment(Element.ALIGN_LEFT);
            table.addCell(c);
        }
        for (LedgerTransaction tx : txs) {
            Portfolio port = tx.getPortfolio();
            Asset asset = tx.getAsset();
            addDataCell(table, tx.getTransactionDate().toString().substring(0, 10), cellFont);
            addDataCell(table, port != null ? nullToEmpty(port.getName()) : "", cellFont);
            addDataCell(table, asset != null ? nullToEmpty(asset.getSymbol()) : "", cellFont);
            addDataCell(table, tx.getType().name(), cellFont);
            addDataCell(table, tx.getQuantity().toPlainString(), cellFont);
            addDataCell(table, tx.getTotalAmount().toPlainString(), cellFont);
        }
        return table;
    }

    private static void addDataCell(PdfPTable table, String text, Font f) {
        PdfPCell c = new PdfPCell(new Phrase(text, f));
        c.setPadding(6);
        c.setBorderColor(RULE);
        table.addCell(c);
    }

    private static String nullToEmpty(String s) {
        return s == null ? "" : s;
    }
}
