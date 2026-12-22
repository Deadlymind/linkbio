/** What LinkBio keeps on this device, apart from the pages themselves (storage.ts). */
import { readKey, removeKey } from "@/kit";
import { deleteAll, listDocs } from "./bio/storage";

/** The page on the home page, once somebody has changed it. */
export const HOME_DRAFT = "home";
/** Which page the home page was taken along as, so that going back and forth leaves no copies behind. */
export const HOME_PAGE = "home-page";
/** Earlier looks from the Remix button. */
export const LOOKS = "looks";

export interface Kept {
  pages: number;
  home: boolean;
  looks: number;
}

export async function countKept(): Promise<Kept> {
  const [pages, home, looks] = await Promise.all([listDocs(), readKey<unknown>(HOME_DRAFT), readKey<unknown>(LOOKS)]);
  return { pages: pages.length, home: Boolean(home), looks: Array.isArray(looks) ? looks.length : 0 };
}

export async function clearKept(): Promise<void> {
  await Promise.all([deleteAll(), removeKey(HOME_DRAFT), removeKey(HOME_PAGE), removeKey(LOOKS)]);
}
