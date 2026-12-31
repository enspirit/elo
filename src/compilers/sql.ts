import { Expr, TypeExpr } from '../ast';
import { IRExpr, IRCall, IRArrayLiteral, IRMemberAccess, inferType, usesInput } from '../ir';
import { transform } from '../transform';
import { InputOptions, readInput } from '../input';
import { Limits, limitsOf, raise } from '../limits';
import { BUILTIN_TYPES, EloType, TypeAnnotations, Types, arrayOf } from '../types';
import { Emitter, emit } from './_emit';
import { EmitContext } from '../stdlib';
import { CONDITIONS, operandKinds } from '../operands';
import { asRaised, createSQLBinding, isJsonb, PG_TYPE, pgTypeOf, jsonFieldPgType, jsonPath } from '../bindings/sql';
import { assertSafeIdentifier, timezoneOf } from './_validate';
import {
  Sql, PgType, array, atTimezone, binding, call, caseWhen, cast, column, jsonObject, jsonText, keyword, textOfUnknownType, letChain, num, op, paren,
  parameter, pathArray, str, timezone as timezoneCode, toText, typedConstant,
} from './sql-code';

/**
 * SQL compilation options
 */
export interface SQLCompileOptions extends InputOptions {
  /**
   * The timezone of the program, by its IANA name: `Europe/Brussels`. NOW and
   * TODAY are read in it, and Date, Datetime and a declared field convert to
   * it what says another. The one of the session by default.
   */
  timezone?: string;
  /** The limits of this compile, where they differ from the defaults: see `Limits`. */
  limits?: Partial<Limits>;
  /** If true, always mark as using input (even if _ is not used) */
  asFunction?: boolean;
  /**
   * Types found for the AST by `typecheckWithAnnotations`, for the tests: the
   * emission they select has to answer what the plain one answers. A host
   * declares its input with `inputType`.
   */
  types?: TypeAnnotations;
  /** Dispatch every call as though no operand type were known. */
  forceDynamic?: boolean;
  /**
   * The columns of the query the expression is put in. A name the program
   * does not bind is read as a column, and PostgreSQL resolves it in the
   * host's query: the name of a table or of an alias there is the whole row.
   * The compiler cannot know that query, so the host says what its columns
   * are, and any other free name is refused. Not given, any name compiles.
   */
  columns?: readonly string[];
}

/**
 * Result of SQL compilation
 */
export interface SQLCompileResult {
  /** The generated SQL code */
  code: string;
  /** Whether the code uses the input parameter $1 */
  usesInput: boolean;
}

/**
 * The families of Elo type PostgreSQL will put in one array.
 *
 * An array carries a single element type, and the constructor coerces its
 * elements to it. Two numbers give a `numeric[]` and a Date next to a Datetime
 * gives a `timestamp[]`, both exactly; anything else mixed is rejected by
 * PostgreSQL itself — `ARRAY[1, 'two']` is "invalid input syntax for type
 * integer". Null is absent on purpose: it is a hole, not a type.
 */
const PG_ARRAY_FAMILY: Partial<Record<string, string>> = {
  int: 'number', float: 'number',
  date: 'temporal', datetime: 'temporal',
  string: 'string', bool: 'bool', duration: 'duration',
  object: 'object', array: 'array', interval: 'interval', fn: 'fn',
};

/** `int` -> `Int`, for an error message the author reads. */
function typeLabel(kind: string): string {
  return kind.charAt(0).toUpperCase() + kind.slice(1);
}

/**
 * Refuse a list SQL cannot hold, rather than emitting an array PostgreSQL will
 * reject.
 *
 * Elo's List is heterogeneous and nests freely, which the other three targets
 * represent directly. A SQL array does neither, so these two shapes have no
 * SQL at all — and saying so here is the restriction Elo accepts in exchange
 * for being portable.
 */
function assertRepresentableList(elements: IRExpr[]): void {
  const families = new Map<string, string>();
  for (const element of elements) {
    const kind = inferType(element).kind;
    // An unknown element could be anything, so there is nothing to object to;
    // if it turns out to clash, PostgreSQL says so at plan time.
    if (kind === 'null' || kind === 'any') continue;
    const family = PG_ARRAY_FAMILY[kind];
    if (family) families.set(family, typeLabel(kind));
  }
  if (families.size > 1) {
    const found = [...families.values()].sort().join(' and ');
    throw new Error(
      `A list mixing ${found} cannot be compiled to SQL: a PostgreSQL array ` +
      `carries a single element type. Use a list of one type, or carry the ` +
      `value as Data — jsonb has no such restriction.`
    );
  }

  // A list of lists is a *two-dimensional* array on PostgreSQL, and those are
  // rectangular: `ARRAY[ARRAY[1], ARRAY[2, 3]]` is rejected as
  // "multidimensional arrays must have array expressions with matching
  // dimensions". Only provable where every part is written in place; `flat()`
  // is exempt because it concatenates the parts instead of building the nest.
  const inner = elements.filter(e => e.type === 'array_literal');
  if (inner.length === elements.length && inner.length > 1) {
    const lengths = new Set(inner.map(e => (e as IRArrayLiteral).elements.length));
    if (lengths.size > 1) {
      throw new Error(
        `A list of lists must be rectangular to compile to SQL, and this one ` +
        `mixes lengths ${[...lengths].sort((a, b) => a - b).join(' and ')}: ` +
        `PostgreSQL has no array of arrays, only multi-dimensional arrays, ` +
        `which require every part to be the same length. flat() works on a ` +
        `ragged list because it concatenates the parts.`
      );
    }
  }
}

// Create the SQL standard library binding
const sqlLib = createSQLBinding();

/**
 * Compiles Elo expressions to PostgreSQL SQL
 *
 * This compiler works in two phases:
 * 1. Transform AST to typed IR
 * 2. Emit SQL from IR
 *
 * If the expression uses `_` (input variable), it is compiled as `$1`
 * (PostgreSQL parameter placeholder).
 */
export function compileToSQL(expr: Expr, options?: SQLCompileOptions): string {
  const result = compileToSQLWithMeta(expr, options);
  return result.code;
}

/**
 * Compiles Elo expressions to SQL with metadata about input usage.
 * Use this when you need to know if the expression uses input parameter $1.
 *
 * Note: SQL compilation allows undefined variables since they represent
 * database column names, not program variables with potential global access.
 */
export function compileToSQLWithMeta(expr: Expr, options?: SQLCompileOptions): SQLCompileResult {
  // SQL allows undefined variables since they represent column names
  const read = readInput(expr, options, { sql: true });
  const ir = transform(read.expr, new Map(), new Set(), read.options);
  const needsInput = usesInput(ir) || options?.asFunction;
  // SQL's prelude is installed in the database rather than emitted, so there
  // are no helpers to collect. See `isPreludePrependable`.
  const limits = limitsOf(options?.limits);
  const timezone = timezoneOf(options?.timezone);
  const input = read.sqlInput && declaredInput(read.sqlInput, timezone, limits);
  const code = toText(emit(ir, emitterFor(options?.columns, input), {
    stripGuards: false, memo: new Map(), limits, timezone,
    answers: answeredDates(ir),
  }, new Set()));

  return { code, usesInput: needsInput || false };
}

/** The kinds a choice or a list with a Datetime in it can hold. */
const TEMPORAL = new Set(['datetime', 'date', 'null', 'any']);

/**
 * The dates a host finds in the answer, which it is given as instants: the
 * answer itself, or what stands in the records and lists it is written as. Each
 * is known to be a Datetime, or may be one: a column next to a Datetime, or a
 * name bound to a column. PostgreSQL gives the sides of a choice and the
 * elements of a list one type, so either all of them are converted or none.
 */
function answeredDates(ir: IRExpr): ReadonlyMap<IRExpr, boolean> {
  const found = new Map<IRExpr, boolean>();
  const bound = new Set<string>();
  const todo = [ir];
  while (todo.length > 0) {
    const node = todo.pop()!;
    if (node.type === 'object_literal') {
      for (const property of node.properties) todo.push(property.value);
      continue;
    }
    if (node.type === 'array_literal' && node.elements.some(element => element.type === 'object_literal')) {
      if (node.elements.every(element => element.type === 'object_literal')) todo.push(...node.elements);
      continue;
    }
    // What one value is a choice of, and what a list is made of.
    const sides: IRExpr[] = [];
    const inside: IRExpr[] = [node];
    while (inside.length > 0) {
      const side = inside.pop()!;
      if (side.type === 'let') {
        for (const binding of side.bindings) bound.add(binding.name);
        if (side.body.type === 'object_literal' || side.body.type === 'array_literal') todo.push(side.body);
        else inside.push(side.body);
      } else if (side.type === 'if') inside.push(side.then, side.else);
      else if (side.type === 'alternative') inside.push(...side.alternatives);
      else if (side.type === 'array_literal' && side === node) inside.push(...side.elements);
      else if (!isFail(side)) sides.push(side);
    }
    const kinds = sides.map(side => inferType(side).kind);
    const [only] = sides;
    if (kinds.includes('datetime')) {
      if (!kinds.every(kind => TEMPORAL.has(kind)) || sides.some((side, i) => kinds[i] === 'any' && side.type === 'member_access')) continue;
      sides.forEach((side, i) => { if (kinds[i] !== 'null') found.set(side, kinds[i] === 'datetime'); });
    } else if (sides.length === 1 && only.type === 'variable' && kinds[0] === 'any' && bound.has(only.name)) found.set(only, false);
  }
  return found;
}

/**
 * How PostgreSQL spells each kind of IR node.
 *
 * The walk itself lives in `_emit.ts`; this is the whole of what makes the
 * emission SQL. Children arrive already emitted — except in the three cases
 * where SQL's data model genuinely differs and the node is needed too:
 * `member_access`, `array_literal` and `alternative`. See `_emit.ts`.
 */
/**
 * A field read as text. Marked when nothing says its type: a String field is
 * text and orders as one, and a field of unknown type may be a number that
 * would order as text.
 */
function textRead(read: Sql, ir: IRMemberAccess): Sql {
  return ir.inferredType.kind === 'any' ? textOfUnknownType(read) : read;
}

/** Whether a member chain starts at the input row (`_`), and only goes through fields. */
function rootedAtInputRow(node: IRExpr): boolean {
  let current: IRExpr = node;
  for (let depth = 0; depth < 100; depth++) {
    if (current.type === 'variable') return current.name === '_';
    if (current.type !== 'member_access') return false;
    current = current.object;
  }
  return false;
}

/**
 * The text of a field, as the type it is declared.
 *
 * A datetime goes through the selector, not a cast: the JSON form of a
 * `timestamptz` column carries its offset, which `::timestamp` drops, leaving
 * the wall time of the session's time zone. `elo_datetime` reads the offset
 * and converts to the timezone of the program, as `Datetime('...')` does, and
 * `elo_day` answers the day of that.
 */
function fieldAs(read: Sql, pg: PgType, timezone: string): Sql {
  if (pg === 'timestamp') return call('elo_datetime', read, timezoneCode(timezone));
  return pg === 'date' ? call('elo_day', read, timezoneCode(timezone)) : cast(read, pg);
}

/**
 * What a declared list field is cast to, by the type of its elements, or
 * nothing when the declaration does not say a type an array can have here.
 */
function listFieldPgType(type: EloType): 'text[]' | 'numeric[]' | 'boolean[]' | 'date[]' | undefined {
  if (type.kind !== 'array' || !('element' in type) || type.element === undefined) return undefined;
  switch (type.element.kind) {
    case 'string': return 'text[]';
    case 'int': case 'float': return 'numeric[]';
    case 'bool': return 'boolean[]';
    case 'date': return 'date[]';
    default: return undefined;
  }
}

/**
 * A declared list field, read as the array it is. The text of a field is no
 * list to PostgreSQL: `elo_list` reads the JSON array, whether the host bound
 * a row with an array column or a jsonb value, and the cast gives the
 * elements their type.
 */
function listRead(json: Sql, pg: 'text[]' | 'numeric[]' | 'boolean[]' | 'date[]'): Sql {
  const texts = call('elo_list', json);
  return pg === 'text[]' ? texts : cast(texts, pg);
}

/** A call of `fail`, which answers nothing. */
function isFail(ir: IRExpr): ir is IRCall {
  return ir.type === 'call' && ir.fn === 'fail' && ir.args.length === 1;
}

/** What `elo_input` is told of a type: a name, or a form and its parts. */
type Described = string | readonly [string, ...unknown[]];

/**
 * A type expression as `elo_input` of the prelude reads it, which is data. The
 * nesting of the type is held to `maxTypeDepth` before this, and what it is
 * written out to is counted here: an AST may hold one node in many places.
 */
function described(type: TypeExpr, limits: Limits): Described {
  let parts = 0;
  const describe = (node: TypeExpr): Described => {
    if (++parts > limits.maxTypeSize) throw new Error(`The type of the input is written out to more than ${limits.maxTypeSize} types: ${raise('maxTypeSize')}`);
    switch (node.kind) {
      case 'type_ref':
        return node.name === 'Boolean' ? 'Bool' : node.name;
      case 'array_type':
        return ['list', describe(node.elementType)];
      case 'union_type':
        return ['union', node.types.map(describe)];
      case 'type_schema': {
        const keys = new Set<string>();
        const properties = node.properties.map(({ key, optional, typeExpr }) => {
          if (keys.has(key)) throw new Error(`Duplicate key '${key.slice(0, 80)}' in the type of the input`);
          keys.add(key);
          return [key, optional === true, describe(typeExpr)];
        });
        const extras = node.extras ?? 'closed';
        return ['record', properties, typeof extras === 'string' ? extras : ['typed', describe(extras)]];
      }
      case 'subtype_constraint':
        throw new Error(
          `A constraint in the type of the input, on '${String(node.variable).slice(0, 80)}', cannot be compiled to SQL: nothing would check it there. ` +
          'Declare the type without it and test the value in the program, or give trustInput (--trust-input) if the input was checked before.'
        );
    }
  };
  return describe(type);
}

/** The input of a program under a declared type, and whether it is jsonb. */
interface DeclaredInput {
  code: Sql;
  isJson: boolean;
}

/**
 * `_` under a declared type: the input, read by that type, wherever the program
 * names it. It is written in place and not bound to a name, so that PostgreSQL
 * can compute it once when it plans the query and still use an index of what it
 * is compared with. A record is jsonb, as every record is here; an input that
 * is one value or a list of them is the value itself.
 */
function declaredInput(type: TypeExpr, timezone: string, limits: Limits): DeclaredInput {
  const description = JSON.stringify(described(type, limits));
  // The timezone of the session is not known when a query is planned, so it is
  // asked for only where the type has a day to work out.
  const zone = description.includes('"Date"') ? timezoneCode(timezone) : keyword('NULL');
  const json = call('elo_input', parameter(), cast(str(description), 'jsonb'), zone);
  const builtin = (node: TypeExpr): EloType => (node.kind === 'type_ref' ? BUILTIN_TYPES[node.name] : undefined) ?? Types.any;
  if (type.kind === 'array_type') {
    const list = listFieldPgType(arrayOf(builtin(type.elementType)));
    return list ? { code: listRead(json, list), isJson: false } : { code: json, isJson: true };
  }
  const itself = builtin(type);
  const pg = jsonFieldPgType(itself);
  if (pg === undefined && itself.kind !== 'string') return { code: json, isJson: true };
  const text = paren(op(json, '#>>', cast(str('{}'), 'text[]')));
  return { code: pg ? fieldAs(text, pg, timezone) : text, isJson: false };
}

/** The emitter, with a free name held to the columns the host declared, and the input to its type. */
function emitterFor(columns: readonly string[] | undefined, input: DeclaredInput | undefined): Emitter<Sql> {
  if (input === undefined) return namesHeldTo(columns, sqlEmitter);
  return namesHeldTo(columns, {
    ...sqlEmitter,
    variable: (name, bound) => name === '_' ? input.code : sqlEmitter.variable(name, bound),
    memberAccess: (object, property, ir, ctx) => memberRead(object, property, ir, ctx, input.isJson),
  });
}

function namesHeldTo(columns: readonly string[] | undefined, emitter: Emitter<Sql>): Emitter<Sql> {
  if (columns === undefined) return emitter;
  if (!Array.isArray(columns) || !columns.every(name => typeof name === 'string')) {
    throw new Error('columns must be a list of names');
  }
  const declared = new Set<string>(columns);
  return {
    ...emitter,
    variable: (name, bound) => {
      if (name !== '_' && !bound && !declared.has(name)) {
        const said = columns.length === 0 ? 'none' : columns.slice(0, 20).join(', ') + (columns.length > 20 ? ', …' : '');
        throw new Error(`'${name.slice(0, 80)}' is not a column of the query: the host declared ${said}`);
      }
      return emitter.variable(name, bound);
    },
  };
}

/** A field, read from the JSON form of what holds it. `inputIsJson`: the input `_` is jsonb already. */
function memberRead(object: Sql, property: string, ir: IRMemberAccess, ctx: EmitContext<Sql>, inputIsJson: boolean): Sql {
  const prop = assertSafeIdentifier(property, 'member_access property');
  const resolved = jsonPath(ir);

  if (resolved) {
    // A chain collapses into one read against the json root, which is not
    // `ir.object`, so this emits the root itself rather than using the
    // object the walk already emitted.
    const root = ctx.emitOnce ? ctx.emitOnce(resolved.root) : ctx.emit(resolved.root);
    // The type of the root says what its fields are, not what PostgreSQL
    // holds it as: the input is a jsonb value or a row of a table, as the
    // host binds `$1`, and a name bound to it is the same. `->>` reads the
    // first only, so anything not built as jsonb here is read from its JSON
    // form, as it is when nothing is declared.
    const isInput = resolved.root.type === 'variable' && resolved.root.name === '_';
    const rootExpr = isJsonb(resolved.root) || (isInput && inputIsJson) ? root : call('to_jsonb', root);
    const keys = resolved.path.map(key => str(assertSafeIdentifier(key, 'member_access property')));
    const list = listFieldPgType(ir.inferredType);
    if (list) return listRead(op(rootExpr, '#>', array(keys)), list);
    // One key is `->>`; a path needs `#>>`, because `jsonb->>'user'` is
    // *text* and reading `.name` off that is not a json operation at all.
    const read = keys.length === 1
      ? jsonText(rootExpr, keys[0])
      : op(rootExpr, '#>>', array(keys));
    // Parenthesised whether or not it is cast: PostgreSQL binds `||` tighter
    // than `->>`, so a bare `a->>'x' || b->>'y'` parses as
    // `a ->> ('x' || b) ->> 'y'` and fails with "operator does not exist:
    // text ->> unknown". A cast used to hide that by parenthesising as a
    // side effect, which held only as long as every read was cast.
    //
    // The read itself is text whatever the field holds. Where the field's
    // type is known the cast says so and the value composes like any other;
    // a String field needs none, since text is what the read already is.
    const pg = jsonFieldPgType(ir.inferredType);
    return pg ? fieldAs(paren(read), pg, ctx.timezone) : textRead(paren(read), ir);
  }

  // A field of the input is read from the input's JSON form, like a field of
  // anything else, and never written `$1.name`. That is a column only when
  // the host binds `$1` as a row that has it: bound as a text, a number or a
  // row without it, PostgreSQL reads it as name($1), and `_.ts_stat` ran the
  // input string as a query. Nothing here knows how `$1` will be bound, so
  // no name is safe to write that way. The read is text unless the input's
  // declared type says more.
  // A field of a column of the input row has no type here (only a declared
  // input type gives it one), and its JSON text would not compare with
  // a number. Refuse it rather than guess.
  if (ir.object.type === 'member_access' && rootedAtInputRow(ir.object) && ir.inferredType.kind === 'any') {
    throw new Error(
      `The field '${prop}' of a column of the input cannot be compiled to SQL ` +
      `without a type: PostgreSQL would read it as a function call on the column. ` +
      `Declare the type of the input with --input-type, so the field has one.`
    );
  }
  // Anything else may be a text or a number, where `x.name` is a function call
  // to PostgreSQL: `.ts_stat` on a text ran the text as a query. Read the field
  // from the JSON form, which answers NULL for a value with no fields.
  const list = listFieldPgType(ir.inferredType);
  if (list) return listRead(op(call('to_jsonb', object), '#>', array([str(prop)])), list);
  const pg = jsonFieldPgType(ir.inferredType);
  const read = paren(op(call('to_jsonb', object), '->>', str(prop)));
  return pg ? fieldAs(paren(read), pg, ctx.timezone) : textRead(read, ir);
}

export const sqlEmitter: Emitter<Sql> = {
  lib: sqlLib,
  // The walk writes a number and a pair of parentheses itself. It has no
  // operand helper to call: PostgreSQL types every expression.
  code: { length: code => code.length, number: num, paren },

  answeredDate: (text, timezone, known) => known ? atTimezone(text, timezone) : call('elo_instant', text, timezoneCode(timezone)),
  passedOn: (text, timezone) => timezone === 'local' ? text : call('elo_calendar', text, timezoneCode(timezone)),

  // What a column holds is not known here, and a `timestamptz` one is read by
  // PostgreSQL in the timezone of the session. That is the one of the program
  // unless it was given one: `elo_calendar` then converts what is an instant,
  // where it stands for a date. A field of a JSON value is a text, which the
  // functions that take a date alone read as Datetime(...) does.
  unknownOperand: (text, operand, ir, timezone) => {
    if (CONDITIONS.has(ir.fn)) return text;
    const kinds = operandKinds(ir.fn, ir.args.length)[ir.args.indexOf(operand)];
    if (kinds && !kinds.includes('DateTime')) return text;
    if (operand.type === 'member_access') {
      return kinds?.length === 1 ? call('elo_datetime', text, timezoneCode(timezone)) : text;
    }
    if (timezone === 'local' || operand.type !== 'variable' || operand.name === '_') return text;
    // Next to a number or a text, it is not a date.
    const other = ir.args.length === 2 ? ir.argTypes[1 - ir.args.indexOf(operand)].kind : 'any';
    return ['int', 'float', 'string', 'bool'].includes(other) ? text : call('elo_calendar', text, timezoneCode(timezone));
  },

  boolLiteral: (value) => keyword(value ? 'TRUE' : 'FALSE'),
  // An Elo Float is an IEEE double on every target, and a Float column is
  // already `double precision` here (PG_TYPE). PostgreSQL reads the bare
  // digits `0.1` as an exact `numeric`, which made `0.1 + 0.2 == 0.3` true in
  // SQL and false everywhere else; the cast makes the literal what it is in
  // the other three.
  floatLiteral: (digits) => cast(num(digits), 'double precision'),
  nullLiteral: keyword('NULL'),

  // Single quotes, with a quote escaped by doubling. E'...' only when the
  // string really holds an escape sequence.
  stringLiteral: (value) => str(value),

  // A typed temporal literal is `DATE <string constant>`: the value must be
  // escaped exactly like any other string constant, backslash included.
  // Doubling the quote alone left a backslash raw, so under
  // standard_conforming_strings=off a value ending in `\` escaped the closing
  // quote and let trailing bytes become SQL (AST-API injection).
  dateLiteral: (value) => typedConstant('DATE', value),

  // ISO8601 to the PostgreSQL TIMESTAMP format, fractions of a second included
  datetimeLiteral: (value) => typedConstant('TIMESTAMP', value.replace('T', ' ').replace('Z', '')),

  durationLiteral: (value) => typedConstant('INTERVAL', value),

  objectLiteral: (properties) => {
    if (properties.length === 0) return cast(str('{}'), 'jsonb');
    return jsonObject(properties.map(p => [p.key, p.value] as const), 'object_literal key');
  },

  arrayLiteral: (elements, ir) => {
    // PostgreSQL rejects `ARRAY[]`: an array constructor takes its element
    // type from its elements, and there are none. The typed empty-array
    // literal is the way to write it, with the element type the list carries.
    // Reached where nothing else supplies one — `typeOf([])` — so the fallback
    // only has to be *an* array.
    if (ir.elements.length === 0) {
      return cast(str('{}'), `${PG_TYPE[ir.elementType.kind] ?? 'text'}[]`);
    }
    assertRepresentableList(ir.elements);
    return array(elements);
  },

  // _ is the input, which is a parameter placeholder
  // A bound name is a let alias and is renamed; a free name is a column of the
  // data, which is what lets `upper(name)` mean the column `name`.
  variable: (name, bound) => {
    if (name === '_') return parameter();
    return bound ? binding(name, 'variable name') : column(name, 'variable name');
  },

  memberAccess: (object, property, ir, ctx) => memberRead(object, property, ir, ctx, false),

  // Bindings are sequential: a binding may use the previous ones. SQL cannot
  // reference an alias within the same SELECT list, so each binding gets its
  // own scope and they are nested here — the other targets emit a flat
  // sequence from the same flattened list.
  letExpr: (bindings, body) => letChain(bindings.map(({ name, value }) => [name, value] as const), body),

  // A branch that is `fail(...)` has no type, and PostgreSQL gives a CASE one
  // type: with elo_fail, which is VOID, the CASE was VOID next to a string
  // and answered an empty value, and did not compile next to a number. The
  // failure is written as a condition instead, and the CASE has the type of
  // its other branch.
  ifExpr: (condition, then, otherwise, ir, ctx) => {
    const thenFails = asRaised(ir.then);
    const elseFails = asRaised(ir.else);
    if (elseFails && !thenFails) {
      return caseWhen([[condition, then], [ctx.emit(elseFails), keyword('NULL')]], keyword('NULL'));
    }
    if (thenFails && !elseFails) {
      return caseWhen([[caseWhen([[condition, ctx.emit(thenFails)]], keyword('FALSE')), keyword('NULL')]], otherwise);
    }
    return caseWhen([[condition, then]], otherwise);
  },

  // COALESCE returns the first non-NULL value, but needs one type for all its
  // arguments where Elo does not: `tuple.x | 0` is a String with an Int
  // default, and a json field read is text, so PostgreSQL refuses to match
  // them. The alternative's value is the first one's, so that is the type the
  // rest are brought to.
  alternative: (alternatives, _ir, ctx) => {
    const target = pgTypeOf(alternatives[0].node);
    const conflict = target !== null && alternatives.some(({ node }) => {
      const type = pgTypeOf(node);
      return type !== null && type !== target;
    });
    const alts = alternatives.map(({ code, node }) =>
      !conflict || target === null || pgTypeOf(node) === target ? code : cast(paren(code), target));
    // `x | fail(...)`: a function that answers its operand or fails, so that
    // the operand is written once and the answer has its type.
    const last = alternatives[alternatives.length - 1].node;
    if (alternatives.length > 1 && isFail(last) && !alternatives.slice(0, -1).some(({ node }) => isFail(node))) {
      const values = alts.slice(0, -1);
      const value = values.length === 1 ? values[0] : call('COALESCE', ...values);
      return call('elo_or_fail', value, ctx.emit(last.args[0]));
    }
    return call('COALESCE', ...alts);
  },

  datapath: (segments) => pathArray(segments),

  // A type definition and a guard have no SQL at all, which is a restriction
  // Elo accepts in exchange for being portable.
  unsupported: {
    lambda: 'Lambda expressions are not supported in SQL target',
    apply: 'Lambda invocation is not supported in SQL target',
    typedef: 'Type definitions are not yet supported in SQL compilation',
    guard: 'Guard expressions are not supported in SQL compilation',
  },
};

