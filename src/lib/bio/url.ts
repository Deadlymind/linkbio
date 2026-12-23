import { t } from "@/i18n";
import { isPhone, readPhone } from "./phone";
import type { ContactBlock } from "./types";

/**
 * URL handling for exported pages.
 *
 * Only a short list of schemes may appear in an exported `href`. Everything a user types (or a
 * JSON import contains) goes through `safeUrl` before it is written into HTML, so a
 * `javascript:` or `data:` URL can never end up in a page.
 */

const WEB = ["http:", "https:"];
const SAFE = ["http:", "https:", "mailto:", "tel:", "sms:"];

export type UrlCheck =
  | { ok: true; href: string; scheme: string; note?: string }
  | { ok: false; reason: "empty" | "scheme" | "invalid"; message: string };

/** C0 controls, DEL and whitespace: browsers strip some of these, so `java\nscript:` is a real trick. */
const JUNK = /[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028-\u202f\ufeff]/g;

const EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;
/** Letters of any script, so münchen.de and пример.рф work without typing https://. */
const DOMAIN = /^(localhost|([\p{L}\p{N}-]+\.)+\p{L}{2,})(:\d+)?([/?#].*)?$/iu;
/** Like JUNK but keeps ordinary spaces, which belong in a link as %20 ("my file.pdf", "text=Hello there"). */
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\ufeff]/g;
const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return "";
  }
};

export function checkUrl(input: string, opts: { webOnly?: boolean } = {}): UrlCheck {
  const raw = (input ?? "").trim();
  if (!raw) return { ok: false, reason: "empty", message: t("Add a link.") };
  let candidate = raw;
  let note: string | undefined;

  const squeezed = raw.replace(JUNK, "");
  const kept = raw.replace(CONTROL, "");
  const schemeMatch = /^([a-z][a-z0-9+.-]*):/i.exec(squeezed);
  const looksLikeHostPort = schemeMatch && /^[a-z0-9.-]+:\d+([/?#]|$)/i.test(squeezed) && (squeezed.includes(".") || /^localhost:/i.test(squeezed));

  if (!schemeMatch || looksLikeHostPort) {
    // tiktok.com/@john.doe has an @ and a dot too, but a slash before the @ means it is a web address.
    if (EMAIL.test(raw) && !raw.slice(0, raw.indexOf("@")).includes("/") && !opts.webOnly) {
      candidate = `mailto:${raw}`;
      note = "Treated as an email address.";
    } else if (isPhone(raw) && !opts.webOnly) {
      candidate = `tel:${readPhone(raw).numbers[0]}`;
      note = "Treated as a phone number.";
    } else if (squeezed.startsWith("//")) {
      candidate = `https:${kept}`;
    } else if (DOMAIN.test(squeezed)) {
      candidate = `https://${kept}`;
      note = "https:// will be added.";
    } else {
      return { ok: false, reason: "invalid", message: t("This does not look like a link. Try https://example.com") };
    }
  } else if (/^(?:tel|sms):/i.test(squeezed)) {
    const said = asCall(raw);
    if (!said) return { ok: false, reason: "invalid", message: t("The phone number is not valid.") };
    candidate = said;
  } else {
    candidate = /^mailto:/i.test(squeezed) ? raw : kept;
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, reason: "invalid", message: t("This link is not valid. Check for typos.") };
  }
  const allowed = opts.webOnly ? WEB : SAFE;
  if (!allowed.includes(url.protocol)) {
    const name = url.protocol.replace(":", "");
    return {
      ok: false,
      reason: "scheme",
      message: opts.webOnly
        ? t('"{scheme}:" links are not allowed here. Use an http or https address.', { scheme: name })
        : t('"{scheme}:" links are not allowed. Use http, https, mailto, tel or sms.', { scheme: name }),
    };
  }
  if (WEB.includes(url.protocol)) {
    // A space belongs in the path or the query, never in the domain ("exam ple.com"): browsers turn it into %20 there.
    if (/%20|\s/.test(url.hostname)) {
      return { ok: false, reason: "invalid", message: t("This link is not valid. Check for typos.") };
    }
    if (!url.hostname || (!url.hostname.includes(".") && url.hostname !== "localhost")) {
      return { ok: false, reason: "invalid", message: t("The address needs a domain, like example.com.") };
    }
    // "www.example,com" is a slip that browsers take for a domain.
    if (!/^(?:[a-z0-9_-]+\.)*[a-z0-9_-]+\.?$/i.test(url.hostname)) {
      return { ok: false, reason: "invalid", message: t("This link is not valid. Check for typos.") };
    }
    if (url.username || url.password) {
      return { ok: false, reason: "invalid", message: t("Links with a user name or password in them are not allowed.") };
    }
  }
  if (url.protocol === "mailto:" && !EMAIL.test(decode(url.pathname.split(",")[0] ?? ""))) {
    return { ok: false, reason: "invalid", message: t("The email address is not valid.") };
  }
  return { ok: true, href: url.href, scheme: url.protocol, note };
}

/** The normalised URL if it is safe to export, otherwise an empty string. */
export function safeUrl(input: string, opts: { webOnly?: boolean } = {}): string {
  const r = checkUrl(input, opts);
  return r.ok ? r.href : "";
}

/** A tel: or sms: address with its number the way phones dial it. Several people can get one text message. */
function asCall(address: string): string {
  const [, scheme, said, rest] = /^\s*(tel|sms):([^?]*)(.*)$/is.exec(address) ?? [];
  if (!scheme) return "";
  // Commas before the last digits are pauses: some people write them down to get past a switchboard.
  const [, main, pauses] = /^(.*\d.*?)([,;]+\d{1,8}#?)$/s.exec(said) ?? ["", said, ""];
  const { numbers } = readPhone(scheme.toLowerCase() === "tel" && main ? main : said);
  if (!numbers.length) return "";
  return scheme.toLowerCase() === "tel" ? `tel:${numbers[0]}${readPhone(main).numbers.length === 1 ? pauses.replace("#", "%23") : ""}${rest}` : `sms:${numbers.join(",")}${rest}`;
}

/** WhatsApp finds a number only with its country code, written without + and zeros in front. "" when the code is missing. */
export function chatNumber(value: string): string {
  const [number = ""] = readPhone(value).numbers;
  const digits = number.replace("+", "");
  return /^[1-9]\d{6,}$/.test(digits) ? digits : "";
}

/** Builds the link for a contact button. Returns "" when the value cannot make a safe link. */
export function contactHref(block: Pick<ContactBlock, "kind" | "value" | "message">): string {
  const value = block.value.trim();
  const message = block.message.trim();
  if (!value) return "";
  switch (block.kind) {
    case "email": {
      const [address, ...query] = value.replace(/^mailto:/i, "").split("?");
      if (!EMAIL.test(address)) return "";
      const others = query.join("?").split("&").filter((one) => one && !(message && /^subject=/i.test(one)));
      const all = message ? [...others, `subject=${encodeURIComponent(message)}`] : others;
      return safeUrl(`mailto:${address}${all.length ? `?${all.join("&")}` : ""}`);
    }
    case "phone": {
      const [number] = readPhone(value).numbers;
      return number ? `tel:${number}` : "";
    }
    case "sms": {
      const [number] = readPhone(value).numbers;
      return number ? safeUrl(`sms:${number}${message ? `?body=${encodeURIComponent(message)}` : ""}`) : "";
    }
    case "whatsapp": {
      if (/^https?:/i.test(value)) return safeUrl(value, { webOnly: true });
      const number = chatNumber(value);
      return number ? `https://wa.me/${number}${message ? `?text=${encodeURIComponent(message)}` : ""}` : "";
    }
    case "telegram": {
      if (/^https?:/i.test(value)) return safeUrl(value, { webOnly: true });
      const user = value.replace(/^(?:www\.)?(?:t|telegram)\.me\//i, "").replace(/^@/, "").replace(/\/+$/, "");
      return /^[A-Za-z0-9_]{3,64}$/.test(user) ? `https://t.me/${user}` : "";
    }
    case "link":
      return safeUrl(value, { webOnly: true });
  }
}

export interface VideoRef {
  provider: "youtube" | "vimeo";
  id: string;
  /** Where the visitor ends up without JavaScript. */
  watchUrl: string;
  /** Loaded only after a click. */
  embedUrl: string;
  providerName: string;
}

/** Recognises YouTube and Vimeo links. The embed URL is rebuilt from the ID, never copied. */
export function parseVideo(input: string): VideoRef | null {
  const href = safeUrl(input, { webOnly: true });
  if (!href) return null;
  const url = new URL(href);
  const host = url.hostname.replace(/^(www|m)\./, "");
  let id = "";
  if (host === "youtu.be") id = url.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com" || host === "music.youtube.com") {
    if (url.pathname === "/watch") id = url.searchParams.get("v") ?? "";
    else {
      const m = /^\/(embed|shorts|live|v)\/([^/?#]+)/.exec(url.pathname);
      if (m) id = m[2];
    }
  }
  if (id) {
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
    return {
      provider: "youtube",
      id,
      watchUrl: `https://www.youtube.com/watch?v=${id}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
      providerName: "YouTube",
    };
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    // The video number, not a showcase, album or group number; an unlisted video keeps its key.
    const m =
      /\/video\/(\d{6,12})(?:$|\/)/.exec(url.pathname) ??
      /^\/(?:channels\/[^/]+\/|groups\/[^/]+\/videos\/)?(\d{6,12})(?:\/([0-9a-f]{6,16}))?\/?$/.exec(url.pathname);
    if (!m) return null;
    const h = m[2] ?? url.searchParams.get("h") ?? "";
    const hash = /^[0-9a-f]{6,16}$/.test(h) ? h : "";
    return {
      provider: "vimeo",
      id: m[1],
      watchUrl: `https://vimeo.com/${m[1]}${hash ? `/${hash}` : ""}`,
      embedUrl: `https://player.vimeo.com/video/${m[1]}?autoplay=1&dnt=1${hash ? `&h=${hash}` : ""}`,
      providerName: "Vimeo",
    };
  }
  return null;
}

/** Short readable form of a link for list rows: `example.com/shop`. */
export function prettyUrl(input: string): string {
  const href = safeUrl(input);
  if (!href) return input.trim();
  try {
    const u = new URL(href);
    if (u.protocol === "mailto:" || u.protocol === "tel:" || u.protocol === "sms:") return decode(u.pathname) || u.pathname;
    return (u.hostname.replace(/^www\./, "") + u.pathname).replace(/\/$/, "");
  } catch {
    return input.trim();
  }
}
