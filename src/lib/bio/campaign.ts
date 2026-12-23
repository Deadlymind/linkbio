/** Campaign tags: words at the end of a web address that tell the statistics of the linked site where a visitor came from. */
import type { Campaign } from "./types";

export const DEFAULT_CAMPAIGN: Campaign = { on: false, source: "linkinbio", medium: "social", name: "", each: true };

/** A text as it can stand in a tag: small letters of any script, digits and hyphens. */
export function asTag(text: string, max = 60): string {
  const words = text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}._~]+/gu, "-");
  // Cut between whole letters. Half of one cannot stand in an address.
  return Array.from(words).slice(0, max).join("").replace(/^-+|-+$/g, "");
}

/** These open a chat. No statistics wait there, and the words would only make the address long. */
const CHATS = /^(?:wa\.me|api\.whatsapp\.com|t\.me|telegram\.me|m\.me|signal\.me)$/;

/** The address with the page's tags. Tags that are already in it stay, and only web addresses get any. */
export function tagged(href: string, campaign: Campaign, title = ""): string {
  if (!campaign.on || !/^https?:/i.test(href)) return href;
  const url = new URL(href);
  if (CHATS.test(url.hostname.replace(/^www\./, ""))) return href;
  const add = (key: string, value: string) => {
    const word = asTag(value);
    // Added to the text, not through searchParams: that would also rewrite what was there before.
    if (word && !url.searchParams.has(key)) url.search = `${url.search ? `${url.search}&` : "?"}${key}=${encodeURIComponent(word)}`;
  };
  add("utm_source", campaign.source);
  add("utm_medium", campaign.medium);
  add("utm_campaign", campaign.name);
  if (campaign.each) add("utm_content", title);
  return url.href;
}
