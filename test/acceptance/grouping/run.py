# Evaluates every text of one target and prints what each answers.
#   python3 run.py <cases.json> <out.json>
import json
import sys
import warnings

warnings.simplefilter('ignore')
cases = json.load(open(sys.argv[1]))['python']


def answer(text):
    try:
        return 'value ' + repr(eval(text, {}))
    except Exception as e:
        return 'error ' + type(e).__name__


json.dump([[answer(c['written']), answer(c['grouped'])] for c in cases], open(sys.argv[2], 'w'))
