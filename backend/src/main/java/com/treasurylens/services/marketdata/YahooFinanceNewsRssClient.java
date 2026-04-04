package com.treasurylens.services.marketdata;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.HtmlUtils;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;
import org.xml.sax.InputSource;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;
import java.io.StringReader;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Yahoo Finance RSS headlines ({@code feeds.finance.yahoo.com/rss/2.0/headline}) — no API key.
 * Unofficial; rate-limit friendly (few requests per user action).
 */
@Component
public class YahooFinanceNewsRssClient {

    private static final Logger log = LoggerFactory.getLogger(YahooFinanceNewsRssClient.class);

    private static final DateTimeFormatter[] PUB_DATE_FORMATTERS =
            new DateTimeFormatter[] {
                DateTimeFormatter.RFC_1123_DATE_TIME,
                DateTimeFormatter.ofPattern("EEE, dd MMM yyyy HH:mm:ss zzz", Locale.ENGLISH),
                DateTimeFormatter.ofPattern("EEE, dd MMM yyyy HH:mm:ss Z", Locale.ENGLISH),
            };

    private static final Pattern TAG = Pattern.compile("<[^>]+>");

    /** Any Unicode space / format char we treat as a normal space (after other fixes). */
    private static final Pattern UNICODE_SPACES =
            Pattern.compile("[\\s\\u00A0\\u1680\\u2000-\\u200A\\u202F\\u205F\\u3000\\uFEFF]+");

    private final RestClient restClient;

    public YahooFinanceNewsRssClient(@Qualifier("yahooFinanceRssRestClient") RestClient restClient) {
        this.restClient = restClient;
    }

    /**
     * @param yahooSymbol Yahoo ticker (e.g. AAPL, BTC-USD, ^GSPC)
     * @param maxItems max items to return from this feed
     */
    public List<ParsedItem> fetchHeadlines(String yahooSymbol, int maxItems) {
        if (!StringUtils.hasText(yahooSymbol) || maxItems <= 0) {
            return List.of();
        }
        String sym = yahooSymbol.trim();
        for (int attempt = 0; attempt < 2; attempt++) {
            try {
                String xml =
                        restClient
                                .get()
                                .uri(
                                        uriBuilder ->
                                                uriBuilder
                                                        .path("/rss/2.0/headline")
                                                        .queryParam("s", sym)
                                                        .queryParam("region", "US")
                                                        .queryParam("lang", "en-US")
                                                        .build())
                                .retrieve()
                                .body(String.class);
                if (xml == null || xml.isBlank()) {
                    return List.of();
                }
                if (xml.length() > 64
                        && (xml.stripLeading().startsWith("<!DOCTYPE")
                                || xml.stripLeading().startsWith("<html"))) {
                    log.debug("Yahoo RSS returned non-XML for {}", sym);
                    return List.of();
                }
                return parseRssItems(xml, maxItems);
            } catch (RestClientResponseException e) {
                int code = e.getStatusCode().value();
                if (code == 429 && attempt == 0) {
                    try {
                        Thread.sleep(400L);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        return List.of();
                    }
                    continue;
                }
                log.debug("Yahoo RSS HTTP {} for {}: {}", code, sym, e.getMessage());
                return List.of();
            } catch (RestClientException e) {
                log.debug("Yahoo RSS failed for {}: {}", sym, e.getMessage());
                return List.of();
            } catch (Exception e) {
                log.debug("Yahoo RSS parse failed for {}: {}", sym, e.getMessage());
                return List.of();
            }
        }
        return List.of();
    }

    private List<ParsedItem> parseRssItems(String xml, int maxItems) throws Exception {
        DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
        factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
        factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
        factory.setExpandEntityReferences(false);
        factory.setNamespaceAware(false);
        DocumentBuilder builder = factory.newDocumentBuilder();
        InputSource source = new InputSource(new StringReader(xml));
        source.setEncoding("UTF-8");
        Document doc = builder.parse(source);
        NodeList items = doc.getElementsByTagName("item");
        List<ParsedItem> out = new ArrayList<>();
        for (int i = 0; i < items.getLength() && out.size() < maxItems; i++) {
            Element el = (Element) items.item(i);
            String title = text(el, "title");
            String link = text(el, "link");
            String pub = text(el, "pubDate");
            if (!StringUtils.hasText(title) || !StringUtils.hasText(link)) {
                continue;
            }
            Instant at = parsePubDate(pub);
            out.add(new ParsedItem(title.trim(), link.trim(), at));
        }
        return out;
    }

    private static String text(Element parent, String tag) {
        NodeList nl = parent.getElementsByTagName(tag);
        if (nl.getLength() == 0) {
            return "";
        }
        return nl.item(0).getTextContent() != null ? nl.item(0).getTextContent().trim() : "";
    }

    private static Instant parsePubDate(String pub) {
        if (!StringUtils.hasText(pub)) {
            return null;
        }
        String s = pub.trim();
        for (DateTimeFormatter f : PUB_DATE_FORMATTERS) {
            try {
                return ZonedDateTime.parse(s, f).toInstant();
            } catch (DateTimeParseException ignored) {
                // try next
            }
        }
        try {
            return Instant.parse(s);
        } catch (Exception ignored) {
            return null;
        }
    }

    /**
     * Normalize RSS titles: strip tags, decode HTML entities, replace Unicode spaces, fix common
     * UTF-8/Latin-1 mojibake around NBSP.
     *
     * <p>Yahoo often uses {@code &nbsp;} / U+00A0 between words. If U+00A0 is stripped before the
     * two-char mojibake sequence U+00C2 U+00A0 (UTF-8 NBSP misread as two code units), a stray U+00C2
     * (Â) remains — so we must replace {@code \u00C2\u00A0} <em>before</em> replacing standalone
     * NBSP, then remove any remaining U+00C2 that sits next to whitespace.
     */
    public static String plainTitle(String raw) {
        if (raw == null) {
            return "";
        }
        String t = TAG.matcher(raw).replaceAll("");
        t = HtmlUtils.htmlUnescape(t);
        t = Normalizer.normalize(t, Normalizer.Form.NFC);
        // UTF-8 NBSP bytes (C2 A0) as two Unicode chars — must run before replacing lone NBSP
        t = t.replace("\u00C2\u00A0", " ");
        // Other NBSP / narrow spaces (incl. from &nbsp; after entity decode)
        t = t.replace('\u00A0', ' ').replace('\u202F', ' ').replace('\u2007', ' ');
        // Stray U+00C2 (Â) left when NBSP was already turned into U+0020, or copy/paste artifacts
        t = t.replaceAll("\u00C2(?=\\s)", "");
        t = t.replaceAll("(?<=\\s)\u00C2", "");
        t = UNICODE_SPACES.matcher(t).replaceAll(" ");
        t = t.replaceAll(" +", " ").trim();
        return t;
    }

    public record ParsedItem(String title, String url, Instant publishedAt) {}
}
