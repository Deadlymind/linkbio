import { afterEach, describe, expect, it } from "vitest";
import { setDictionary } from "@/i18n";
import { isSample, placeFor, type Taken } from "./classic";
import { createDoc } from "./defaults";
import { getExample } from "./examples";
import v1 from "./fixtures/page-v1.json";
import { named } from "./storage";

const from = (doc: object) => ({ ...JSON.parse(JSON.stringify(doc)), version: 1 });

describe("pages that nobody has made", () => {
  afterEach(() => setDictionary("en", {}));

  it("are the ones the classic builder stores by itself", () => {
    expect(isSample(from(createDoc()))).toBe(true);
    expect(isSample(from(getExample("shop")!.build()))).toBe(true);
    setDictionary("de", { "Untitled page": "Unbenannte Seite" });
    expect(isSample(from(createDoc()))).toBe(true);
  });

  it("are not the ones somebody has changed, copied or brought", () => {
    const empty = from(createDoc());
    expect(isSample({ ...empty, updatedAt: empty.createdAt + 900 })).toBe(false);
    expect(isSample({ ...empty, name: "Untitled page (copy)" })).toBe(false);
    // From a file without dates: then both are the moment it was opened.
    expect(isSample({ ...empty, blocks: [{ ...empty.blocks[0], url: "https://dotmarigold.com" }, ...empty.blocks.slice(1)] })).toBe(false);
    expect(isSample({ ...from(getExample("shop")!.build()), name: "Kiln & Clay (copy)" })).toBe(false);
    expect(isSample(v1)).toBe(false);
    // This design never stored one, so a page of its first evening is always somebody's.
    expect(isSample({ ...empty, version: 2 })).toBe(false);
    for (const odd of [null, "text", {}, { version: 1 }]) expect(isSample(odd)).toBe(false);
  });
});

describe("the place of a page from the classic design", () => {
  const taken = (mine = "p1", at = 10): Taken => ({ id: "p1", at, mine });
  const with_ = (pages: Record<string, number>) => (id: string) => pages[id];

  it("is its own when there is nothing here", () => {
    expect(placeFor("p1", undefined, with_({}))).toEqual({ id: "p1", beside: false });
    // Deleted here, then changed over there: it comes back as the page it was.
    expect(placeFor("p1", taken(), with_({ p2: 5 }))).toEqual({ id: "p1", beside: false });
  });

  it("is that of the version before it, as long as nobody has changed that one here", () => {
    expect(placeFor("p1", taken(), with_({ p1: 10 }))).toEqual({ id: "p1", beside: false });
    expect(placeFor("p1", taken("p9"), with_({ p1: 77, p9: 10 }))).toEqual({ id: "p9", beside: true });
  });

  it("is a new one after changes on both sides", () => {
    expect(placeFor("p1", taken(), with_({ p1: 11 }))).toBe("new");
    expect(placeFor("p1", undefined, with_({ p1: 10 }))).toBe("new");
    expect(placeFor("p1", taken("p9"), with_({ p1: 77, p9: 12 }))).toBe("new");
    expect(placeFor("p1", taken("p9"), with_({ p1: 77 }))).toBe("new");
  });
});

describe("a name with something added", () => {
  it("gives way itself, not what sets it apart", () => {
    const copy = (name: string) => `${name} (copy)`;
    expect(named(copy, "Kiln & Clay")).toBe("Kiln & Clay (copy)");
    const long = named(copy, "🫖".repeat(60));
    expect(long).toMatch(/^(🫖)+ \(copy\)$/u);
    expect(long.length).toBeLessThanOrEqual(80);
  });
});
