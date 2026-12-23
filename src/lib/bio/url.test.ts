import { describe, expect, it } from "vitest";
import { asTag, DEFAULT_CAMPAIGN, tagged } from "./campaign";
import { checkUrl, contactHref, parseVideo, safeUrl } from "./url";

/** Everything here would run code or open a file if it got into a page. */
export const DANGEROUS = [
  "javascript:alert(1)",
  "JaVaScRiPt:alert(1)",
  "  javascript:alert(1)",
  "java\nscript:alert(1)",
  "java\tscript:alert(1)",
  "\u0001javascript:alert(1)",
  "javascript\u200b:alert(1)",
  "javascript://example.com/%0aalert(1)",
  "data:text/html,<script>alert(1)</script>",
  "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
  "vbscript:msgbox(1)",
  "file:///C:/Users/secret.txt",
  "blob:https://example.com/1234",
  "view-source:https://example.com",
  "intent://example.com#Intent;scheme=https;end",
];

describe("checkUrl", () => {
  it.each(DANGEROUS)("refuses %j", (value) => {
    expect(checkUrl(value).ok).toBe(false);
    expect(safeUrl(value)).toBe("");
    expect(contactHref({ kind: "link", value, message: "" })).toBe("");
    expect(contactHref({ kind: "whatsapp", value, message: "" })).toMatch(/^(https:.*)?$/);
    expect(parseVideo(value)).toBeNull();
  });

  it.each([
    ["example.com", "https://example.com/"],
    ["www.example.com/shop?a=1#b", "https://www.example.com/shop?a=1#b"],
    ["//example.com/x", "https://example.com/x"],
    ["http://example.com", "http://example.com/"],
    ["localhost:3000", "https://localhost:3000/"],
    ["example.com:8080/a", "https://example.com:8080/a"],
    ["münchen.de", "https://xn--mnchen-3ya.de/"],
    ["example.com/my file.pdf", "https://example.com/my%20file.pdf"],
    ["hello@example.com", "mailto:hello@example.com"],
    ["tiktok.com/@john.doe", "https://tiktok.com/@john.doe"],
    ["+33 1 23 45 67 89", "tel:+33123456789"],
    ["mailto:hello@example.com?subject=Hi", "mailto:hello@example.com?subject=Hi"],
  ])("reads %s", (value, href) => expect(safeUrl(value)).toBe(href));

  it.each(["", "   ", "hello", "exam ple.com", "https://", "https://nodomain", "www.example,com", "https://user:secret@example.com", "mailto:nobody", "tel:12"])("does not take %j for a link", (value) => expect(checkUrl(value).ok).toBe(false));

  it("takes only web addresses where it is told to", () => {
    expect(safeUrl("mailto:hello@example.com", { webOnly: true })).toBe("");
    expect(safeUrl("tel:+331234567", { webOnly: true })).toBe("");
    expect(safeUrl("example.com", { webOnly: true })).toBe("https://example.com/");
  });
});

describe("contact and video links", () => {
  it.each([
    ["email", "studio@example.com", "A question", "mailto:studio@example.com?subject=A%20question"],
    ["phone", "+1 (555) 0177", "", "tel:+15550177"],
    ["sms", "+1 555 0177", "Hello there", "sms:+15550177?body=Hello%20there"],
    ["whatsapp", "0044 (0)20 7946 0000", "", "https://wa.me/442079460000"],
    ["telegram", "@example_name", "", "https://t.me/example_name"],
    ["link", "example.com/contact", "", "https://example.com/contact"],
  ] as const)("%s", (kind, value, message, href) => expect(contactHref({ kind, value, message })).toBe(href));

  it("puts the subject of the page in the place of one that came with the address", () => {
    const mail = (value: string, message = "") => contactHref({ kind: "email", value, message });
    expect(mail("mailto:me@example.com?subject=Old&cc=you@example.com", "New one")).toBe("mailto:me@example.com?cc=you@example.com&subject=New%20one");
    expect(mail("mailto:me@example.com?subject=Old")).toBe("mailto:me@example.com?subject=Old");
  });

  it("knows the ways to write a video", () => {
    for (const url of ["https://youtu.be/aqz-KE-bpKQ?t=4", "https://www.youtube.com/watch?v=aqz-KE-bpKQ&list=x", "m.youtube.com/shorts/aqz-KE-bpKQ"]) expect(parseVideo(url)?.embedUrl).toBe("https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?autoplay=1&rel=0");
    expect(parseVideo("https://vimeo.com/76979871/abcdef1234")?.embedUrl).toBe("https://player.vimeo.com/video/76979871?autoplay=1&dnt=1&h=abcdef1234");
    for (const url of ["https://youtube.com/@example", "https://youtube.com.evil.example/watch?v=aqz-KE-bpKQ", 'https://youtu.be/"><script>'])
      expect(parseVideo(url)).toBeNull();
  });
});

// Worked out by hand from the dialling rules of each country. What is dialled from abroad has the country code and no zero behind it.
describe("phone numbers", () => {
  const call = (value: string) => contactHref({ kind: "phone", value, message: "" });

  it.each([
    ["+49 (0)30 123456", "+4930123456"],
    ["+44 (0)20 7946 0958", "+442079460958"],
    ["+49 030 123456", "+4930123456"],
    ["0049 30 123456", "+4930123456"],
    ["(+49) 170 1234567", "+491701234567"],
    // In Italy the zero belongs to the number, from abroad as well.
    ["+39 (0)6 1234 5678", "+390612345678"],
    ["+39 06 1234 5678", "+390612345678"],
    ["030/123456", "030123456"],
    ["(030) 12 34-56", "030123456"],
    ["Tel.: +33 1 23 45 67 89", "+33123456789"],
    ["tel:+33123456789", "+33123456789"],
    ["+٤٩ ٣٠ ١٢٣٤٥٦", "+4930123456"],
    ["＋８１ ９０ １２３４ ５６７８", "+819012345678"],
    ["+1 555 123 4567 ext. 12", "+15551234567"],
    ["+1 (555) 123-4567 x89", "+15551234567"],
    ["1-800-FLOWERS", "18003569377"],
    ["+49 30 123456, +49 170 1234567", "+4930123456"],
    ["030 123456 / 0170 1234567", "030123456"],
    ["112", "112"],
  ])("dials %s", (written, dialled) => {
    expect(call(written)).toBe(`tel:${dialled}`);
    expect(contactHref({ kind: "sms", value: written, message: "" })).toBe(`sms:${dialled}`);
  });

  it("reads them the same way where any address may stand", () => {
    expect(safeUrl("+49 (0)30 123456")).toBe("tel:+4930123456");
    expect(safeUrl("030/123456")).toBe("tel:030123456");
    expect(safeUrl("tel:+49 (0)30 123456")).toBe("tel:+4930123456");
    expect(safeUrl("sms:+49 (0)170 1234567?body=Hi")).toBe("sms:+491701234567?body=Hi");
    // A date and a pair of years are no numbers to call.
    for (const text of ["2019 - 2024", "12.05.2026", "24/12/2026"]) expect(safeUrl(text), text).toBe("");
  });

  it.each(["call me maybe", "+49 30", "12", "+49 30 CALLME", "1234567890123456789"])("does not dial %j", (value) => expect(call(value)).toBe(""));

  it("needs the country code for WhatsApp, which knows no other numbers", () => {
    const chat = (value: string) => contactHref({ kind: "whatsapp", value, message: "" });
    expect(chat("+49 (0)170 1234567")).toBe("https://wa.me/491701234567");
    expect(chat("49 170 1234567")).toBe("https://wa.me/491701234567");
    expect(chat("0170 1234567")).toBe("");
    expect(chat("030 123456")).toBe("");
  });
});

describe("campaign tags", () => {
  const on = { ...DEFAULT_CAMPAIGN, on: true, source: "Instagram", medium: "Bio link", name: "Spring 2027" };

  it("adds words that statistics understand", () => {
    expect(tagged("https://example.com/shop", on, "Prints & postcards")).toBe("https://example.com/shop?utm_source=instagram&utm_medium=bio-link&utm_campaign=spring-2027&utm_content=prints-postcards");
    expect(asTag("  Été à la mer  ")).toBe("été-à-la-mer");
    expect(asTag("???")).toBe("");
  });

  it("keeps what is in the address, letter by letter", () => {
    expect(tagged("https://example.com/?q=a%20b&utm_source=poster#top", { ...on, medium: "", name: "", each: false })).toBe("https://example.com/?q=a%20b&utm_source=poster#top");
    expect(tagged("https://example.com/?q=a%20b#top", { ...on, medium: "", name: "", each: false })).toBe("https://example.com/?q=a%20b&utm_source=instagram#top");
  });

  it("cuts a long word between two letters, never through one", () => {
    // This letter takes two places, and the sixtieth place was in the middle of one.
    const name = `a${"𠮷".repeat(70)}`;
    expect(tagged("https://example.com/", { ...on, source: "x", medium: "", name: "" }, name)).toBe(`https://example.com/?utm_source=x&utm_content=${encodeURIComponent(`a${"𠮷".repeat(59)}`)}`);
    expect(tagged("https://example.com/", { ...on, source: name, medium: name, name })).toMatch(/^https:\/\/example\.com\/\?utm_source=a%F0/);
  });

  it("leaves chats alone, which have no statistics", () => {
    for (const href of ["https://wa.me/491701234567?text=Hi", "https://t.me/example_name"]) expect(tagged(href, on, "x")).toBe(href);
  });

  it("leaves everything alone that is no web address, and all of them while switched off", () => {
    expect(tagged("mailto:a@example.com", on, "x")).toBe("mailto:a@example.com");
    expect(tagged("tel:+331234567", on, "x")).toBe("tel:+331234567");
    expect(tagged("", on, "x")).toBe("");
    expect(tagged("https://example.com/", { ...on, on: false }, "x")).toBe("https://example.com/");
  });
});
