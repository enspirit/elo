# Runs the matrix on Python. See run.js for what an outcome is.
import itertools
import json
import sys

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
    if isinstance(v, (int, float)): return number(v)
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


out = []
declared = []
for index, call in enumerate(MATRIX['calls']):
    try:
        fn = load(MINE['calls'][index])
    except SyntaxError as e:
        # Code the target cannot read is the host's own error on every combination.
        def fn(*args, error=e): raise error
    out.append([outcome(lambda: fn(*args)) for args in combinations(call['arity'])])
    # The same call compiled with its operands declared: the operands are the fields of the input.
    variants = []
    for code in MINE['declared'][index]:
        typed = eval(code, G)
        variants.append([
            outcome(lambda: typed(dict(zip('abc', list(args) + [None] * (3 - len(args))))))
            for args in combinations(call['arity'])
        ])
    declared.append(variants)
json.dump({'calls': out, 'declared': declared}, open(sys.argv[2], 'w'))
