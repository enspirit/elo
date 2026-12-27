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
