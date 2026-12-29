(function(_) { return (function() { if (!(((true) ? (1) : (2)) == 1)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(((5 > 3) ? ("yes") : ("no")) == "yes")) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(((1 > 2) ? ("a") : (((2 > 1) ? ("b") : ("c")))) == "b")) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(((10 > 5) ? (100 + 1) : (200 - 1)) == 101)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!((() => { const v_x = 10; return ((v_x > 5) ? ("big") : ("small")); })() == "big")) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(((true) ? ((() => { const v_x = 1; return v_x + 1; })()) : ((() => { const v_y = 2; return v_y + 2; })())) == 2)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(((true && true) ? (1) : (0)) == 1)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(((true) ? (true) : (false)))) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(((5 > 3) ? (10 == 10) : (false)))) throw new Error("Assertion failed"); return true; })(); })(null);




(function(_) { return (function() { if (!(1 + ((true) ? (10) : (20)) == 11)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(1 + ((false) ? (10) : (20)) == 21)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(((true) ? (10) : (20)) + 1 == 11)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(((false) ? (10) : (20)) + 1 == 21)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(2 * ((false) ? (3) : (4)) == 8)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(((false) ? (3) : (4)) * 2 == 8)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(10 - ((false) ? (3) : (4)) == 6)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kDiv(l, r) { if (typeof r === 'number' && (typeof l === 'number' || kIsDuration(l)) && r === 0) pRaise('schema', null, 'division by zero'); if (typeof r === 'number' && typeof l === 'number') return l / r; if (typeof r === 'number' && kIsDuration(l)) return Duration.fromMillis(l.toMillis() / r); return kNoOperator('/', l, r); } function kFlagged(v, flag) { return v !== null && typeof v === 'object' && v[flag] === true; } function kInherits(v, method) { return typeof v[method] === 'function' && !Object.prototype.hasOwnProperty.call(v, method); } function kIsDateTime(v) { return kFlagged(v, 'isLuxonDateTime') && kInherits(v, 'toMillis'); } function kIsDuration(v) { return kFlagged(v, 'isLuxonDuration') && kInherits(v, 'toMillis'); } function kIsInterval(v) { return kFlagged(v, 'isLuxonInterval') && kInherits(v, 'toDuration'); } function kNoOperator(op, l, r) { pRaise('schema', null, kTypeOf(l) + ' ' + op + ' ' + kTypeOf(r) + ' is not an Elo operation'); } function kTypeOf(v) { if (v === null || v === undefined) return 'Null'; if (typeof v === 'number') return Number.isInteger(v) ? 'Int' : 'Float'; if (typeof v === 'boolean') return 'Bool'; if (typeof v === 'string') return 'String'; if (typeof v === 'function') return 'Function'; if (Array.isArray(v)) return 'List'; if (kIsDuration(v)) return 'Duration'; if (kIsDateTime(v)) return 'DateTime'; if (kIsInterval(v)) return 'Interval'; return 'Tuple'; } function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!(kDiv(12, ((false) ? (3) : (4))) == 3)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!("a" + ((false) ? ("b") : ("c")) == "ac")) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(-((false) ? (3) : (4)) == -4)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(!((false) ? (true) : (false)))) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(((false) ? (1) : (2)) == 2 && ((true) ? (1) : (2)) == 1)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(((false) ? (1) : (2)) + ((true) ? (10) : (20)) == 12)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kRound(x) { return x < 0 ? -Math.round(-x) : Math.round(x); } function kRoundTo(x, n) { const f = Math.pow(10, n); return kRound(x * f) / f; } return (function() { if (!(kRoundTo(((false) ? (1.26) : (2.34)), 1) == 2.3)) throw new Error("Assertion failed"); return true; })(); })(null);
