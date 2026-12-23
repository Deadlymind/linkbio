/** What LinkBio keeps on this device, apart from the pages themselves (storage.ts). */
import { readKey, removeKey } from "@/kit";
import { classicPages, clearClassic } from "./bio/classic";
import { deleteAll, listDocs } from "./bio/storage";

/** The page on the home page, once somebody has changed it. */
export const HOME_DRAFT = "home";
/** Which page the home page was taken along as, so that going back and forth leaves no copies behind. */
export const HOME_PAGE = "home-page";
/** Earlier looks from the Remix button. */
export const LOOKS = "looks";

export interface Kept {
  pages: number;
  /** Pages that the classic design keeps. Copies of them are among the others. */
  classic: number;
  home: boolean;
  looks: number;
}

export async function countKept(): Promise<Kept> {
  const [pages, classic, home, looks] = await Promise.all([listDocs(), classicPages(), readKey<unknown>(HOME_DRAFT), readKey<unknown>(LOOKS)]);
  return { pages: pages.length, classic: classic.length, home: Boolean(home), looks: Array.isArray(looks) ? looks.length : 0 };
}

/** Everything means everything: the pages of the classic design go too. */
export async function clearKept(): Promise<void> {
  await Promise.all([deleteAll(), clearClassic(), removeKey(HOME_DRAFT), removeKey(HOME_PAGE), removeKey(LOOKS)]);
}
