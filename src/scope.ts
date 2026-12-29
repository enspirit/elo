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
 * the depth guard bounds, and not its size.
 *
 * Nothing in the compiler copies an environment with `new Map(env)` or
 * `new Set([...names, name])`. `scope.unit.test.ts` checks that.
 */
export interface Names {
  has(name: string): boolean;
}

export interface Bindings<V> extends Names {
  get(name: string): V | undefined;
}

export class Scope<V> implements Bindings<V> {
  private readonly own = new Map<string, V>();

  constructor(private readonly parent?: Bindings<V>) {}

  has(name: string): boolean {
    let scope: Bindings<V> | undefined = this;
    while (scope instanceof Scope) {
      if (scope.own.has(name)) return true;
      scope = scope.parent;
    }
    return scope !== undefined && scope.has(name);
  }

  get(name: string): V | undefined {
    let scope: Bindings<V> | undefined = this;
    while (scope instanceof Scope) {
      if (scope.own.has(name)) return scope.own.get(name);
      scope = scope.parent;
    }
    return scope?.get(name);
  }

  /** Binds a name in this scope, shadowing the parents without touching them. */
  set(name: string, value: V): this {
    this.own.set(name, value);
    return this;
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
