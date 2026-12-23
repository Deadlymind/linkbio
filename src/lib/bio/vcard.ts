import type { VCardBlock } from "./types";
import { readPhone } from "./phone";
import { contactHref, safeUrl } from "./url";

/** Escapes a value for a vCard 3.0 text field. */
function v(value: string): string {
  return value
    .trim()
    .replace(/\\/g, "\\\\")
    .replace(/\r\n?|\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/** Folds long lines at 75 bytes, as the vCard format asks. Splits between characters only. */
function fold(line: string): string {
  const enc = new TextEncoder();
  let out = "";
  let width = 0;
  for (const ch of line) {
    const size = enc.encode(ch).length;
    if (width + size > 74) {
      out += "\r\n ";
      width = 1;
    }
    out += ch;
    width += size;
  }
  return out;
}

/** The address without "mailto:", or "" when nobody can write to it. */
export const cardEmail = (b: Pick<VCardBlock, "email">): string => (contactHref({ kind: "email", value: b.email, message: "" }) ? b.email.trim().replace(/^mailto:/i, "").replace(/\?.*$/, "") : "");

export function buildVCard(b: VCardBlock): string {
  const email = cardEmail(b);
  const full = [b.firstName, b.lastName].map((s) => s.trim()).filter(Boolean).join(" ") || b.org.trim();
  const website = b.website.trim() ? safeUrl(b.website, { webOnly: true }) : "";
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${v(b.lastName)};${v(b.firstName)};;;`,
    `FN:${v(full)}`,
    b.org.trim() ? `ORG:${v(b.org)}` : "",
    b.role.trim() ? `TITLE:${v(b.role)}` : "",
    ...readPhone(b.phone).numbers.map((number) => `TEL;TYPE=CELL:${number}`),
    email ? `EMAIL;TYPE=INTERNET:${v(email)}` : "",
    website ? `URL:${v(website)}` : "",
    b.address.trim() ? `ADR;TYPE=WORK:;;${v(b.address)};;;;` : "",
    b.note.trim() ? `NOTE:${v(b.note)}` : "",
    "END:VCARD",
  ];
  return lines.filter(Boolean).map(fold).join("\r\n") + "\r\n";
}

/** Letters that do not fall apart into a plain letter and its accent. */
const PLAIN: Record<string, string> = { ß: "ss", æ: "ae", œ: "oe", ø: "o", ł: "l", đ: "d", ð: "d", þ: "th", ħ: "h", ı: "i" };

export function vcardFileName(b: VCardBlock): string {
  const base = [b.firstName, b.lastName].join(" ").trim() || b.org.trim() || "contact";
  const slug = base
    .toLowerCase()
    .replace(/[ßæœøłđðþħı]/g, (letter) => PLAIN[letter])
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 40);
  return `${slug || "contact"}.vcf`;
}

export function vcardDataUrl(b: VCardBlock): string {
  return `data:text/vcard;charset=utf-8,${encodeURIComponent(buildVCard(b))}`;
}
