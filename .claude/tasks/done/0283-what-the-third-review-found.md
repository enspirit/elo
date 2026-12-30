# What the third review found

The independent review read the branch at 0281. The compile-time part of what
it found is in 0282. The rest:

## A decimal next to a float

0279 made a decimal a Float and tested it with 2.5, which a float holds
exactly, and with every float of a call replaced at once. `Decimal('0.1') ==
0.1` is false in Python and `<` true: a decimal next to a float, of a value a
float does not hold. And a `BigDecimal` zero divisor passed Ruby's zero check,
which asked for an Integer or a Float.

The matrix has `0.1` among its values, replaces each float alone as well as
all together, and hands a decimal zero where it hands the integer one. Red
before: Python 8 calls, Ruby 31 (`==`, `!=`, `<`, `>`, `<=`, `>=`, `/`, `%`).
The helpers that compare take `kNum` / `k_num` of their operands.

## JavaScript: Datetime of a string

`pDatetime` and `kDatetime` handed the string to Luxon without matching the
grammar first, which CLAUDE.md asks and the three other targets did:
`Datetime('12')` was today at noon. `kIsoDatetime` is the grammar of the
others. Five lines in `reference/selector-grammar.elo`, red on JavaScript
only, 5 of 5.

## SQL: a declared input bound as a row, again

* `let x = _ in x.price` wrote `v_x->>'price'`. 0279 wrapped the input alone.
  Any root not built as jsonb here is read from `to_jsonb`.
* A declared Datetime was `(...)::timestamp` of the JSON text, which for a
  `timestamptz` column carries an offset the cast drops. It is
  `elo_datetime(...)`, the selector.

"Declared-input probes" of `test-sql.sh`, the row one under `SET TIME ZONE
'Asia/Tokyo'`: 6 of the 8 new ones red.

## Left

A declared list field of the input (`length(_.tags)`) does not compile to
working SQL, bound as a row or as jsonb: the read is text. PostgreSQL refuses
it. It needs a conversion from a JSON array, which is a feature.
