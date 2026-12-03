












(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: 1}), "a") == 1)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: 1}), "a") != 2)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: 1.5}), "a") == 1.5)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: 1.0}), "a") == 1)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: true}), "a") == true)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: false}), "a") != true)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: "x"}), "a") == "x")) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: DateTime.fromISO("2024-01-15", { zone: "utc" })}), "a").toMillis() === DateTime.fromISO("2024-01-15", { zone: "utc" }).toMillis())) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: DateTime.fromISO("2024-01-15T10:30:00Z", { zone: "utc" })}), "a").toMillis() === DateTime.fromISO("2024-01-15T10:30:00Z", { zone: "utc" }).toMillis())) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: 1}), "a") + 1 == 2)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: 7}), "a") - 2 == 5)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: 3}), "a") * 3 == 9)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: 10}), "a") / 4 == 2.5)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: 1, b: 2}), "a") + kMember(({a: 1, b: 2}), "b") == 3)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: "x", b: "y"}), "a") + kMember(({a: "x", b: "y"}), "b") == "xy")) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: 10}), "a") > 9)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: 10}), "a") >= 10)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: 10}), "a") < 11)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: 1, b: 2}), "a") < kMember(({a: 1, b: 2}), "b"))) throw new Error("Assertion failed"); return true; })(); })(null);

(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: "a", b: "b"}), "a") < kMember(({a: "a", b: "b"}), "b"))) throw new Error("Assertion failed"); return true; })(); })(null);




(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: "x"}), "a").toUpperCase() == "X")) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!(kMember(({a: " x "}), "a").trim() == "x")) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!((() => { const v_o = ({n: 10}); return kMember(v_o, "n"); })() == 10)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!((() => { const v_o = ({n: 10}); return kMember(v_o, "n") + 5; })() == 15)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } function pFail(p, m, c, k, l) { return { success: false, path: p, message: m || '', value: null, cause: c || [], kind: k || 'schema', label: l }; } function pInt(v, p) { if (typeof v === 'number' && Number.isInteger(v)) return pOk(v, p); if (typeof v === 'string' && /^[+-]?\d+$/.test(v.trim())) return pOk(parseInt(v.trim(), 10), p); return pFail(p, 'expected Int, got ' + (v === null ? 'Null' : typeof v === 'string' ? JSON.stringify(v) : typeof v)); } function pOk(v, p) { return { success: true, path: p, message: '', value: v, cause: [] }; } function pUnwrap(r) { if (r.success) return r.value; function findError(e) { if (e.message) return e; if (e.cause && e.cause[0]) return findError(e.cause[0]); return e; } const err = findError(r); const e = new Error((err.path || '.') + ': ' + (err.message || 'type error')); e.kind = err.kind || 'schema'; e.path = err.path || '.'; if (err.label) e.label = err.label; throw e; } return (function() { if (!((() => { const v_o = ({x: "12"}); return pUnwrap(pInt((kMember(v_o, "x") ?? 0), '')); })() == 12)) throw new Error("Assertion failed"); return true; })(); })(null);






(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!((() => { const v_o = ({n: 10}); const v_n = kMember(v_o, "n"); return v_n; })() == 10)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!((() => { const v_o = ({n: 10}); const v_n = kMember(v_o, "n"); return v_n + 5; })() == 15)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!((() => { const v_o = ({n: 10}); const v_n = kMember(v_o, "n"); const v_m = v_n; return v_m * 2; })() == 20)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!((() => { const v_o = ({n: 10}); const v_n = kMember(v_o, "n"); const v_m = v_n; return v_m > 9; })() == true)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!((() => { const v_o = ({f: 1.5}); const v_f = kMember(v_o, "f"); return v_f; })() == 1.5)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!((() => { const v_o = ({b: true}); const v_b = kMember(v_o, "b"); return v_b; })() == true)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!((() => { const v_o = ({d: DateTime.fromISO("2024-01-15", { zone: "utc" })}); const v_d = kMember(v_o, "d"); return v_d; })().toMillis() === DateTime.fromISO("2024-01-15", { zone: "utc" }).toMillis())) throw new Error("Assertion failed"); return true; })(); })(null);

(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!((() => { const v_o = ({s: "x"}); const v_s = kMember(v_o, "s"); return v_s + "-a"; })() == "x-a")) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMember(o, k) { if (o === null || typeof o !== 'object') return null; return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; } return (function() { if (!((() => { const v_o = ({s: "a", t: "b"}); const v_s = kMember(v_o, "s"); const v_t = kMember(v_o, "t"); return v_s < v_t; })() == true)) throw new Error("Assertion failed"); return true; })(); })(null);
