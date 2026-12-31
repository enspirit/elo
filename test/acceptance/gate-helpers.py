#!/usr/bin/env python3
"""What the Python helpers may reach.

gate-python.py holds the emitted expression to a grammar and exempts the
helpers. The helpers are where a value somebody else chose meets Python's own
objects, so what they name is a list too: no eval, exec, open, getattr or
__import__, no dunder but these three, no module but these. Adding a name is a
decision about what a helper may reach.

Usage: gate-helpers.py <file>, the source of every helper.
"""
import ast
import sys

# now, utcoffset, zoneinfo and ZoneInfo are one timezone per program: kNow reads
# the clock, and kWall says in the timezone of the program what an instant is.
# threading, for its `local` alone, holds how many functions of the program are
# running on the thread that runs it (kEnter).
ATTRIBUTES = set("""
FunctionType __init__ __name__ __eq__ _months _ms _years append astimezone bit_length calendar_months ceil count local date datetime day
divide end find floor from_iso from_timedelta fullmatch get group hour inf is_integer isfinite isoformat items join keys
kind label loads log2 minus minute month monthrange negate now path plus pop reduce replace scale second
split sqrt start startswith strip time_ms timedelta timezone to_ms total_seconds tzinfo utc utcoffset values weekday year
""".split())
NAMES = set("""
callable Exception OverflowError RecursionError TypeError ValueError ZoneInfo _Decimal _dt _threading _types abs all any bool calendar
chr dict enumerate float functools hash id int isinstance json len list math max min namedtuple range re
repr set sorted staticmethod str sum super timedelta tuple type zip
""".split())
# getattr is for kAttributes alone, the ready-made dig of a compile with dig: 'attributes',
# which reads an attribute of an object of the host: no other helper may name it.
ONLY_IN = {'getattr': 'kAttributes'}
MODULES = {'math', 'functools', 'datetime', 're', 'types', 'decimal', 'collections', 'calendar', 'json', 'zoneinfo', 'threading'}


def violations(source):
    tree = ast.parse(source)
    nodes = list(ast.walk(tree))
    bound = {n.id for n in nodes if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store)}
    bound |= {n.arg for n in nodes if isinstance(n, ast.arg)}
    bound |= {n.name for n in nodes if isinstance(n, (ast.FunctionDef, ast.ClassDef, ast.ExceptHandler)) and n.name}
    found = []
    granted = {id(n) for f in nodes if isinstance(f, ast.FunctionDef) for n in ast.walk(f)
               if isinstance(n, ast.Name) and ONLY_IN.get(n.id) == f.name}
    for n in nodes:
        if isinstance(n, ast.Attribute) and n.attr not in ATTRIBUTES:
            found.append('attribute ' + n.attr)
        elif isinstance(n, ast.Name) and n.id not in NAMES and n.id not in bound and id(n) not in granted:
            found.append('name ' + n.id)
        elif isinstance(n, ast.Import):
            found += ['module ' + a.name for a in n.names if a.name not in MODULES]
        elif isinstance(n, ast.ImportFrom) and n.module not in MODULES:
            found.append('module ' + str(n.module))
        elif isinstance(n, (ast.Global, ast.Nonlocal, ast.Await, ast.Yield, ast.With)):
            found.append(type(n).__name__)
    return sorted(set(found))


BAD = [
    'def k(x): return eval(x)', 'def k(x): exec(x)', 'def k(x): return getattr(x, "y")', 'import os',
    'from subprocess import run', 'def k(x): return x.__class__', 'def k(x): return __import__(x)',
    'def k(x): return open(x)', 'def k(x): return x.format(x)', 'def k(x): return globals()',
    'def k(x): return x.__globals__', 'def k(x):\n    with x: pass',
]
missed = [source for source in BAD if not violations(source)]
if missed:
    sys.exit('Python helpers gate: accepts ' + ' | '.join(missed))

with open(sys.argv[1], encoding='utf-8') as f:
    found = violations(f.read())
for v in found:
    print('  ✗ ' + v + ' is not on the list of what a Python helper may reach')
print('Python helpers: %d self-tests passed, %d violations' % (len(BAD), len(found)))
sys.exit(1 if found else 0)
