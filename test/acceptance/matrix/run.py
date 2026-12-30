# Runs the matrix on Python. See run.js for what an outcome is.
import itertools
import json
import sys
from decimal import Decimal

MATRIX = json.load(open(sys.argv[1]))
MINE = MATRIX['targets']['python']
G = {}
exec(MINE['prelude'], G)
Duration, Interval, dt = G['EloDuration'], G['EloInterval'], G['_dt']


def number(x):
    try:
        y = float('%.9g' % x)
        return str(int(y)) if y == int(y) else repr(y)
    except Exception:
        return {'inf': 'Infinity', '-inf': '-Infinity'}.get(str(x), 'NaN')


def show(v):
    if v is None: return 'null'
    if isinstance(v, bool): return str(v).lower()
    if isinstance(v, (int, float, Decimal)): return number(v)
    if isinstance(v, str): return json.dumps(v)
    if isinstance(v, Duration): return 'DUR' + number(v.to_ms())
    if isinstance(v, dt.datetime): return 'DT' + number(v.replace(tzinfo=dt.timezone.utc).timestamp() * 1000)
    if isinstance(v, Interval): return 'IV'
    if isinstance(v, list): return '[' + ','.join(map(show, v)) + ']'
    if isinstance(v, dict): return '{' + ','.join(str(k) + ':' + show(x) for k, x in v.items()) + '}'
    if callable(v): return 'FN'
    return 'OBJECT ' + type(v).__name__


def load(code):
    return eval(code, G)(None)


values = [load(code) for code in MINE['values']]
values3 = [load(code) for code in MINE['values3']]
def outcome(call):
    try:
        return show(call())
    except BaseException as e:
        kind = getattr(e, 'kind', None)
        if kind: return '!' + kind
        if type(e) is Exception or type(e).__name__ == 'EloFailure': return '!refused'
        return '!native ' + type(e).__name__ + ' ' + str(e)[:90]


def combinations(arity):
    return list(itertools.product(values3 if arity == 3 else values, repeat=arity))


def is_zero(a):
    return isinstance(a, int) and not isinstance(a, bool) and a == 0


def as_floats(args):
    """The same operands, with the float zero for the integer one: a decimal zero is a Float."""
    return [0.0 if is_zero(a) else a for a in args]


def as_decimal(args, only=None):
    """The same operands, a float replaced by the decimal a database driver hands the host: all of them, or one."""
    return [Decimal(repr(a)) if isinstance(a, float) and only in (None, i) else a for i, a in enumerate(as_floats(args))]


def decimals(name, fn, arity, expected):
    """A decimal from the host is a Float: the call answers what it answers on the float."""
    for i, args in enumerate(combinations(arity)):
        if not any(isinstance(a, float) or is_zero(a) for a in args): continue
        on_float = outcome(lambda: fn(as_floats(args))) if any(is_zero(a) for a in args) else expected[i]
        # Every float a decimal, then each alone: a decimal next to a float is another case.
        for only in [None] + [p for p, a in enumerate(as_floats(args)) if isinstance(a, float)][:arity if arity > 1 else 0]:
            got = outcome(lambda: fn(as_decimal(args, only)))
            if got == on_float: continue
            decimal.append(('' if only is None else 'operand %d a decimal, ' % (only + 1)) + name + ' given ' + ', '.join(map(show, as_floats(args))) + ': ' + got[:60] + ', and ' + on_float[:40] + ' on the float')


out = []
declared = []
decimal = []
for index, call in enumerate(MATRIX['calls']):
    try:
        fn = load(MINE['calls'][index])
    except SyntaxError as e:
        # Code the target cannot read is the host's own error on every combination.
        def fn(*args, error=e): raise error
    out.append([outcome(lambda: fn(*args)) for args in combinations(call['arity'])])
    decimals(call['name'], lambda args: fn(*args), call['arity'], out[-1])
    # The same call compiled with its operands declared: the operands are the fields of the input.
    variants = []
    for code, mode in zip(MINE['declared'][index], MINE['modes'][index]):
        typed = eval(code, G)
        on_input = lambda args, typed=typed: typed(dict(zip('abc', list(args) + [None] * (3 - len(args)))))
        variants.append([outcome(lambda: on_input(args)) for args in combinations(call['arity'])])
        # A trusted input holds what its type converts to, and no decimal.
        if mode != 'trusted': decimals(call['name'] + ' declared', on_input, call['arity'], variants[-1])
    declared.append(variants)
json.dump({'calls': out, 'declared': declared, 'decimal': decimal}, open(sys.argv[2], 'w'))
