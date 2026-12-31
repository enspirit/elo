





(function(_) { return (function() { if (!((10 - 8) == 2)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!((10 - 8) / 4 == 0.5)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!((2 + 3) == 5)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!((2 * 3) == 6)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kFinite(x) { if (!Number.isFinite(x)) pRaise('schema', null, 'expected a finite number, got ' + x); return x; } function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!(Math.trunc(kFinite(7.5 - 0.5)) == 7)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kFinite(x) { if (!Number.isFinite(x)) pRaise('schema', null, 'expected a finite number, got ' + x); return x; } function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!(Math.trunc(kFinite(3.2 + 3.3)) == 6)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(String(1 + 2) == "3")) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(String(10 - 8) == "2")) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { return (function() { if (!(3 == 3)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kFinite(x) { if (!Number.isFinite(x)) pRaise('schema', null, 'expected a finite number, got ' + x); return x; } function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!(Math.trunc(kFinite(3.7)) == 3)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(String(42) == "42")) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kQuote(s) { return JSON.stringify(s.length > 100 ? s.slice(0, 100) + '...' : s); } function pFail(w, m, k, l) { w[2] = { path: '', message: m, kind: k || 'schema', label: l }; return null; } function pFloat(v, w) { if (typeof v === 'number') return v; if (typeof v === 'string' && /^[ \t\n\r\f\v]*[+-]?(?:[0-9]+(?:[.][0-9]*)?|[.][0-9]+)(?:[eE][+-]?[0-9]+)?[ \t\n\r\f\v]*$/.test(v)) return parseFloat(v); return pFail(w, 'expected Float, got ' + (v === null ? 'Null' : typeof v === 'string' ? kQuote(v) : typeof v)); } function pRead(parser, v) { const w = [0, 0, null]; const r = parser(v, w); if (!w[2]) return r; const { path, message, kind, label } = w[2]; const e = new Error((path || '.') + ': ' + message); e.kind = kind; e.path = path || '.'; if (label) e.label = label; throw e; } return (function() { if (!(pRead(pFloat, "2.5") == 2.5)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kQuote(s) { return JSON.stringify(s.length > 100 ? s.slice(0, 100) + '...' : s); } function pFail(w, m, k, l) { w[2] = { path: '', message: m, kind: k || 'schema', label: l }; return null; } function pInt(v, w) { if (typeof v === 'number' && Number.isInteger(v)) return v; if (typeof v === 'string' && /^[ \t\n\r\f\v]*[+-]?[0-9]+[ \t\n\r\f\v]*$/.test(v)) { const n = parseInt(v, 10); return Number.isFinite(n) ? n : pFail(w, 'a whole number is one a float holds, of at most 1024 bits'); } return pFail(w, 'expected Int, got ' + (v === null ? 'Null' : typeof v === 'string' ? kQuote(v) : typeof v)); } function pRead(parser, v) { const w = [0, 0, null]; const r = parser(v, w); if (!w[2]) return r; const { path, message, kind, label } = w[2]; const e = new Error((path || '.') + ': ' + message); e.kind = kind; e.path = path || '.'; if (label) e.label = label; throw e; } return (function() { if (!(pRead(pInt, "42") == 42)) throw new Error("Assertion failed"); return true; })(); })(null);
