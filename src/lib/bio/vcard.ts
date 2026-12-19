import type { VCardBlock } from "./types";
import { safeUrl } from "./url";

/** Escapes a value for a vCard 3.0 text field. */
function v(value: string): string {
  return value
    .trim()
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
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

export function buildVCard(b: VCardBlock): string {
  const full = [b.firstName, b.lastName].map((s) => s.trim()).filter(Boolean).join(" ") || b.org.trim();
  const website = b.website.trim() ? safeUrl(b.website, { webOnly: true }) : "";
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${v(b.lastName)};${v(b.firstName)};;;`,
    `FN:${v(full)}`,
    b.org.trim() ? `ORG:${v(b.org)}` : "",
    b.role.trim() ? `TITLE:${v(b.role)}` : "",
    b.phone.trim() ? `TEL;TYPE=CELL:${v(b.phone.replace(/[^\d+\s().-]/g, ""))}` : "",
    b.email.trim() ? `EMAIL;TYPE=INTERNET:${v(b.email)}` : "",
    website ? `URL:${v(website)}` : "",
    b.address.trim() ? `ADR;TYPE=WORK:;;${v(b.address)};;;;` : "",
    b.note.trim() ? `NOTE:${v(b.note)}` : "",
    "END:VCARD",
  ];
  return lines.filter(Boolean).map(fold).join("\r\n") + "\r\n";
}

export function vcardFileName(b: VCardBlock): string {
  const base = [b.firstName, b.lastName].join(" ").trim() || b.org.trim() || "contact";
  const slug = base
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .toLowerCase()
    .slice(0, 40);
  return `${slug || "contact"}.vcf`;
}

export function vcardDataUrl(b: VCardBlock): string {
  return `data:text/vcard;charset=utf-8,${encodeURIComponent(buildVCard(b))}`;
}
