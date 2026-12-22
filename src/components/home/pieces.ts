/** Blocks that lie on the table of the home page, filled in, so that each one shows what it is for. */
import { createBlock } from "@/lib/bio/defaults";
import { starterBlock } from "@/lib/bio/starter";
import type { Block, BlockType } from "@/lib/bio/types";

const make = <T extends BlockType>(type: T, change: Partial<Extract<Block, { type: T }>>): Block => starterBlock({ ...createBlock(type), ...change } as Block);

const inDays = (days: number): string => {
  const day = new Date(Date.now() + days * 86_400_000);
  day.setMinutes(0, 0, 0);
  return day.toISOString();
};

export const PIECES: readonly { type: BlockType; make: () => Block }[] = [
  { type: "link", make: () => make("link", { title: "My little shop", subtitle: "Open when the light is on", url: "https://example.com/shop", leading: "icon", icon: "shopping-bag" }) },
  { type: "faq", make: () => make("faq", { title: "", items: [{ id: "q", q: "Is the pear all right?", a: "It is a pear. It has always looked like this." }] }) },
  { type: "countdown", make: () => make("countdown", { title: "The next sheet lands in", target: inDays(5), doneText: "It has landed" }) },
  { type: "text", make: () => make("text", { text: "Commissions are open. Fruit gladly, vegetables on request.", card: true }) },
  { type: "contact", make: () => make("contact", { label: "Write to me", value: "hello@example.com" }) },
  { type: "vcard", make: () => make("vcard", { firstName: "Dot", lastName: "Marigold", role: "Illustrator", email: "hello@example.com", website: "https://example.com" }) },
  { type: "header", make: () => make("header", { text: "Things to hold" }) },
  { type: "divider", make: () => make("divider", { style: "wave" }) },
];
