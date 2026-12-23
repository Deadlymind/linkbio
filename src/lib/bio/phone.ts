/** Phone numbers the way people write them, and the way a phone dials them. */

const SEVERAL = (codes: string) => new Set(codes.split(" "));
/** The first zero is only dialled at home in these countries. Behind the country code it leads nowhere. */
const HOME_ZERO = SEVERAL("20 27 31 32 33 40 41 43 44 46 48 49 51 54 55 56 57 58 60 61 62 63 64 66 81 82 84 86 90 91 92 93 94 95 98 212 213 218 233 234 249 251 254 255 256 260 263 264 353 355 358 359 370 373 374 380 381 382 383 385 386 387 389 421 591 593 595 598 855 856 880 886 961 962 963 964 966 967 970 971 972 977 992 993 994 995 996 998");
/** Here a zero at the beginning belongs to the number, from abroad as well. */
const OWN_ZERO = SEVERAL("39 225 229 242 378 379");

const codeOf = (number: string, codes: ReadonlySet<string>) => [1, 2, 3].some((length) => codes.has(number.slice(0, length)));
const KEYS = ["abc", "def", "ghi", "jkl", "mno", "pqrs", "tuv", "wxyz"];
/** Extensions as they are written on business cards. Somebody has to key them in when the call is answered. */
const EXTENSION = /(\d[\s).,;-]*)(?:ext(?:ension|n)?|x|#|durchwahl|dw|poste|int(?:erno)?|anexo|ramal|доб(?:авочный)?|вн(?:утр)?)(?:\s*[.:=])?\s*\d{1,6}(?!\d)/giu;

/** A digit of any script as 0 to 9: the ten of a script stand next to each other. */
function plainDigit(sign: string): string {
  if (!/\p{Nd}/u.test(sign) || /\d/.test(sign)) return sign;
  const at = sign.codePointAt(0) ?? 0;
  let value = 0;
  while (value < 9 && /\p{Nd}/u.test(String.fromCodePoint(at - value - 1))) value++;
  return String(value);
}
/** The same text with plain digits and spaces, and without signs that cannot be seen. */
const tidy = (input: string) => Array.from(input.normalize("NFKC"), plainDigit).join("").replace(/\p{Cf}/gu, "").replace(/\s+/g, " ").trim();

/** One written number as a phone dials it, or "" when it is none. */
function dialled(part: string): string {
  // The zero in "+49 (0)30" is only for calls from the same country.
  let number = part.replace(/\(\s*0\s*\)/g, "o").replace(/[^\do]/g, "");
  let abroad = part.includes("+") || /^[1-9]\d{0,2}o/.test(number);
  if (!abroad && /^00[1-9][\do]{6}/.test(number)) {
    abroad = true;
    number = number.slice(2);
  }
  if (!abroad) {
    number = number.replace(/o/g, "0");
    return number.length >= 3 && number.length <= 15 ? number : "";
  }
  number = number.replace(/o/g, codeOf(number, OWN_ZERO) ? "0" : "");
  const code = [2, 3].find((length) => HOME_ZERO.has(number.slice(0, length)));
  if (code && number[code] === "0") number = number.slice(0, code) + number.slice(code + 1);
  return /^[1-9]\d{6,14}$/.test(number) && !(code && number[code] === "0") ? `+${number}` : "";
}

/** 1-800-FLOWERS: letters stand for the keys they are printed on, in numbers of North America. */
function fromLetters(text: string): string {
  const [, free, said] = /^(?:\+?1[\s.-]*)?\(?([2-9]\d\d)\)?[\s.-]+((?=.*[a-z]{3})[a-z\d][a-z\d\s.-]*)$/i.exec(text) ?? [];
  if (!said || (!/^8(?:00|33|44|55|66|77|88)$/.test(free) && /[a-z]/.test(said))) return "";
  const digits = said.toLowerCase().replace(/[a-z]/g, (letter) => String(KEYS.findIndex((key) => key.includes(letter)) + 2)).replace(/\D/g, "");
  return digits.length === 7 ? `${text.startsWith("+") ? "+1" : /^1/.test(text) ? "1" : ""}${free}${digits}` : "";
}

export interface PhoneNumbers {
  /** Ready to dial, with a + in front where the country code is known. */
  numbers: string[];
  /** Somebody has to key in an extension by hand. */
  extension: boolean;
  /** There is something behind the first number that is not dialled with it. */
  more: boolean;
}

/** Every phone number in a text, in its order. */
export function readPhone(input: string): PhoneNumbers {
  let extension = false;
  const text = tidy(input).replace(EXTENSION, (_, before: string) => {
    extension = true;
    return `${before.trimEnd()} `;
  });
  const vanity = fromLetters(text.replace(/^[^\d+(]+/, "").trim());
  if (vanity) return { numbers: [vanity], extension, more: false };

  const numbers: string[] = [];
  let more = false;
  // Words and a second + part one number from the next for sure. Signs do so when what stands before them is long enough to be one.
  for (const piece of text.replace(/\(?\+/g, "\n$&").split(/[^\d\s().+/,;|\p{Pd}−·]+|\n/u)) {
    let waiting = "";
    const settle = (part: string) => {
      const number = dialled(part);
      if (number) numbers.push(number);
      else if (numbers.length && /\d/.test(part)) more = true;
      waiting = "";
    };
    for (const part of piece.split(/[/,;|]/)) {
      const [before, now] = [waiting, part].map((one) => one.replace(/\D/g, "").length);
      if (before > 6 || (before === 6 && now >= 6)) settle(waiting);
      waiting += part;
    }
    settle(waiting);
  }
  return { numbers, extension, more: more || numbers.length > 1 };
}

/** Dates, years, opening hours and addresses of machines look like numbers to call. */
const SOMETHING_ELSE = [
  /^\d{1,2}[./-]\s?\d{1,2}[./-]\s?(?:19|20)\d\d$/,
  /^(?:19|20)\d\d[./-]\d{1,2}[./-]\d{1,2}$/,
  /^\d{1,2}[./-](?:19|20)\d\d$/,
  /^(?:19|20)\d\d ?[/\p{Pd}] ?(?:19|20)?\d\d$/u,
  /^\d{1,2}\.\d\d ?\p{Pd} ?\d{1,2}\.\d\d$/u,
  /^(?!\d\d(?:\.\d\d){3}$)\d{1,3}(?:\.\d{1,3}){3}$/,
];

/** Nothing but a phone number, for fields where any address may stand. */
export function isPhone(input: string): boolean {
  const text = tidy(input);
  return /^[+(\d][+\d\s()./\p{Pd}]{5,60}$/u.test(text) && !SOMETHING_ELSE.some((pattern) => pattern.test(text)) && readPhone(text).numbers.length > 0;
}
