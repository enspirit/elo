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
out = []
for index, call in enumerate(MATRIX['calls']):
    fn = load(MINE['calls'][index])
    results = []
    for args in itertools.product(values3 if call['arity'] == 3 else values, repeat=call['arity']):
        try:
            outcome = show(fn(*args))
        except BaseException as e:
            kind = getattr(e, 'kind', None)
            if kind: outcome = '!' + kind
            elif type(e) is Exception or type(e).__name__ == 'EloFailure': outcome = '!refused'
            else: outcome = '!native ' + type(e).__name__ + ' ' + str(e)[:90]
        results.append(outcome)
    out.append(results)
json.dump(out, open(sys.argv[2], 'w'))
