/**
 * The value a table maps `key` to, for its own keys only.
 *
 * A name written by a program or a host is a value, and a plain object answers
 * for inherited names too: `table['constructor']` is Object's constructor. Every
 * table a user-written name is looked up in goes through this.
 */
export function ownEntry<T>(table: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;
}

/**
 * Longest text used as a key as it is. V8 hashes a string of more than 16,383
 * characters to its length, so a Map of long texts of one length compares each
 * with every other: a compile of 66 KB took half a minute in one Set.
 */
const PIECE = 4_096;

/**
 * Numbers texts: two have one number exactly when they are equal, whatever
 * their length. A long one is the numbers of its pieces, again and again until
 * one piece is left. A Map or a Set whose keys the compiler builds, and which
 * grow with the program, is keyed on these (as `kIntern` does when a program runs).
 */
export class TextNumbers {
  private readonly numbers = new Map<string, number>();
  /** What this table retains, in characters. */
  size = 0;

  of(text: string): number {
    let folds = 0;
    while (text.length > PIECE) {
      const pieces: number[] = [];
      for (let at = 0; at < text.length; at += PIECE) pieces.push(this.number(`piece:${text.slice(at, at + PIECE)}`));
      text = pieces.join();
      folds++;
    }
    // How often it was folded is part of the key: a text may spell the numbers of another.
    return this.number(`${folds}:${text}`);
  }

  private number(key: string): number {
    let number = this.numbers.get(key);
    if (number === undefined) {
      number = this.numbers.size;
      this.numbers.set(key, number);
      this.size += key.length;
    }
    return number;
  }
}
