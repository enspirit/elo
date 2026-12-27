/**
 * Field specifications, typed against the AST declarations.
 *
 * A spec is plain runtime data (`RuntimeSpec`) carrying a phantom type `T`:
 * the TypeScript type of the values it accepts. The phantom is a function
 * type `(value: T) => T`, which makes `Spec<T>` *invariant* in `T`, so a
 * `Spec<string>` is not a `Spec<string | number>` and the reverse is not
 * either. `schema.ts` then requires, for every field of every node, a spec
 * whose phantom type is exactly the field's declared type: a field changed in
 * `src/ast.ts` and not here fails `tsc`.
 */
import type {
  Expr, TypeExpr, SourceLocation, LetBinding, ObjectProperty, Constraint,
  TypeSchemaProperty, TypeBinding,
} from '../ast';

/**
 * The records of the AST that are not discriminated nodes: they are reached
 * only through a field whose declared type names them.
 */
export interface RecordTypes {
  SourceLocation: SourceLocation;
  LetBinding: LetBinding;
  ObjectProperty: ObjectProperty;
  Constraint: Constraint;
  TypeSchemaProperty: TypeSchemaProperty;
  TypeBinding: TypeBinding;
}

export type RecordName = keyof RecordTypes;

export type RuntimeSpec =
  | { readonly t: 'string'; readonly pattern?: RegExp; readonly label?: string }
  | { readonly t: 'number'; readonly integer?: boolean; readonly min?: number }
  | { readonly t: 'boolean' }
  | { readonly t: 'enum'; readonly values: readonly string[] }
  | { readonly t: 'array'; readonly of: RuntimeSpec; readonly minItems?: number; readonly uniqueBy?: string }
  | { readonly t: 'optional'; readonly of: RuntimeSpec }
  | { readonly t: 'expr' }
  | { readonly t: 'typeExpr' }
  | { readonly t: 'record'; readonly name: RecordName }
  | { readonly t: 'oneOf'; readonly options: readonly RuntimeSpec[] };

export type Spec<T> = RuntimeSpec & { readonly __type?: (value: T) => T };

function spec<T>(s: RuntimeSpec): Spec<T> {
  return s as Spec<T>;
}

export const str: Spec<string> = spec({ t: 'string' });

/**
 * An identifier, as the parser reads one (`[A-Za-z_][A-Za-z0-9_]*`). Every
 * name the emitters write into target code is checked against it: a name that
 * is not one cannot be written as a binding, a member or a column.
 */
export const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
export const ident: Spec<string> = spec({ t: 'string', pattern: IDENTIFIER, label: 'an identifier' });

/**
 * A type name, as the parser reads one: an identifier starting with an
 * uppercase letter. A lowercase name such as `constructor` is not a type, and
 * the emitters must never look one up as if it were a built-in parser.
 */
export const TYPE_NAME = /^[A-Z][A-Za-z0-9_]*$/;
export const typeName: Spec<string> = spec({ t: 'string', pattern: TYPE_NAME, label: 'a type name' });

/** A finite number: NaN and the infinities are not data. */
export const num: Spec<number> = spec({ t: 'number' });
/** An integer index, zero or more: a datapath position. */
export const index: Spec<number> = spec({ t: 'number', integer: true, min: 0 });
/** An integer position, one or more: a source line or column. */
export const natural: Spec<number> = spec({ t: 'number', integer: true, min: 1 });
export const bool: Spec<boolean> = spec({ t: 'boolean' });
export const expr: Spec<Expr> = spec({ t: 'expr' });
export const typeExpr: Spec<TypeExpr> = spec({ t: 'typeExpr' });

export function oneOfStrings<const L extends readonly [string, ...string[]]>(...values: L): Spec<L[number]> {
  return spec({ t: 'enum', values });
}

/**
 * A list. `minItems` is the least the factories allow; `uniqueBy` names a field
 * whose values must differ across the elements (a `let` binds each name once).
 */
export function arrayOf<T>(
  of: Spec<T>,
  rules: { minItems?: number; uniqueBy?: string } = {},
): Spec<T[]> {
  return spec({ t: 'array', of, ...rules });
}

/** A field the type declares optional: absent, or `undefined`, or `of`. */
export function optional<T>(of: Spec<T>): Spec<T | undefined> {
  return spec({ t: 'optional', of });
}

export function record<N extends RecordName>(name: N): Spec<RecordTypes[N]> {
  return spec({ t: 'record', name });
}

/**
 * Either of two specs. The value's JSON category (string, number, boolean,
 * object) picks the branch, so the two must not share one — which holds of
 * every union `src/ast.ts` declares.
 */
export function either<A, B>(a: Spec<A>, b: Spec<B>): Spec<A | B> {
  return spec({ t: 'oneOf', options: [a, b] });
}

type OptionalKeys<T> = { [K in keyof T]-?: {} extends Pick<T, K> ? K : never }[keyof T];

/**
 * The fields of `T` other than its discriminator `D`, each with a spec of
 * exactly its declared type. Optional fields need an `optional(...)` spec.
 */
export type FieldsSchema<T, D extends keyof T | never> = {
  readonly [K in Exclude<keyof T, D>]-?: Spec<
    K extends OptionalKeys<T> ? Exclude<T[K], undefined> | undefined : T[K]
  >;
};
