/**
 * What is in scope at one point of a walk over a program.
 *
 * Every walk in the compiler (the checker, the transform, the emission) opens a
 * scope where the program does. Copying the enclosing names into the new scope
 * makes one construct cost as much as everything declared around it, so a
 * program with N declarations and N scopes costs N², which is how a small
 * program held the compiler for minutes. A `Scope` holds only its own names and
 * asks its parent for the rest: opening one is free, whatever surrounds it.
 *
 * A read walks up the parents, so it costs the *nesting* of the program, which
 * the depth guard bounds, and not its size. A name bound again in one `let` is
 * not nesting: `again` gives the scope from there on, in the same table.
 *
 * Nothing in the compiler copies an environment with `new Map(env)` or
 * `new Set([...names, name])`. `compile-cost.unit.test.ts` checks that.
 */
export interface Names {
  has(name: string): boolean;
}

export interface Bindings<V> extends Names {
  get(name: string): V | undefined;
}

/** What a name is bound to, from one turn of its scope on (see `Scope.again`). */
interface Entry<V> {
  since: number;
  value: V;
}

export class Scope<V> implements Bindings<V> {
  /** By name, in the order of the turns. Shared by the turns of one scope. */
  private own = new Map<string, Entry<V>[]>();
  private turn = 0;
  private last = { turn: 0 };

  constructor(private readonly parent?: Bindings<V>) {}

  has(name: string): boolean {
    let scope: Bindings<V> | undefined = this;
    while (scope instanceof Scope) {
      if (scope.entry(name) !== undefined) return true;
      scope = scope.parent;
    }
    return scope !== undefined && scope.has(name);
  }

  get(name: string): V | undefined {
    let scope: Bindings<V> | undefined = this;
    while (scope instanceof Scope) {
      const entry = scope.entry(name);
      if (entry !== undefined) return entry.value;
      scope = scope.parent;
    }
    return scope?.get(name);
  }

  /**
   * The scope that comes after this one: it sees what this one binds, and what
   * it binds itself this one does not see. For a name bound again, when a
   * function still holds the scope it was written in. It means what
   * `new Scope(this)` does, and is no level more to read through: a `let` that
   * binds a thousand names again was a thousand scopes, one in the other.
   */
  again(): Scope<V> {
    // Something came after this one already, and the two must not see each other.
    if (this.turn !== this.last.turn) return new Scope(this);
    const next = new Scope<V>(this.parent);
    next.own = this.own;
    next.last = this.last;
    next.turn = ++this.last.turn;
    return next;
  }

  /** Binds a name in this scope, shadowing the parents without touching them. */
  set(name: string, value: V): this {
    const entries = this.own.get(name);
    if (entries === undefined) {
      this.own.set(name, [{ since: this.turn, value }]);
      return this;
    }
    const at = this.before(entries);
    if (at > 0 && entries[at - 1].since === this.turn) entries[at - 1].value = value;
    else entries.splice(at, 0, { since: this.turn, value });
    return this;
  }

  private entry(name: string): Entry<V> | undefined {
    const entries = this.own.get(name);
    return entries === undefined ? undefined : entries[this.before(entries) - 1];
  }

  /** How many of these were bound by this turn or one before it. */
  private before(entries: readonly Entry<V>[]): number {
    if (entries[entries.length - 1].since <= this.turn) return entries.length;
    let from = 0;
    let to = entries.length - 1;
    while (from < to) {
      const middle = (from + to) >> 1;
      if (entries[middle].since <= this.turn) from = middle + 1;
      else to = middle;
    }
    return from;
  }

  /** How many names this scope binds itself: it grows, and nothing leaves it. */
  get ownSize(): number {
    return this.own.size;
  }
}

/** A set of names with the same layering. */
export class NameScope implements Names {
  private readonly own: Set<string>;
  private readonly provenNames = new Set<string>();

  constructor(private readonly parent?: Names, names: Iterable<string> = []) {
    this.own = new Set(names);
  }

  has(name: string): boolean {
    let scope: Names | undefined = this;
    while (scope instanceof NameScope) {
      if (scope.own.has(name)) return true;
      scope = scope.parent;
    }
    return scope !== undefined && scope.has(name);
  }

  /**
   * Binds a name. `proven` says that the kind of its value is known from how
   * the value was built, which the innermost binding of a name decides.
   */
  add(name: string, proven = false): this {
    this.own.add(name);
    if (proven) this.provenNames.add(name);
    else this.provenNames.delete(name);
    return this;
  }

  /** Whether the binding a use of `name` refers to here holds a proven value. */
  proves(name: string): boolean {
    let scope: Names | undefined = this;
    while (scope instanceof NameScope) {
      if (scope.own.has(name)) return scope.provenNames.has(name);
      scope = scope.parent;
    }
    return false;
  }

  get ownSize(): number {
    return this.own.size;
  }
}
