






(function(_) { return (function() { if (!("ab".toUpperCase() == "AB")) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!("AB".toLowerCase() == "ab")) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!("abc".length == 3)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!("  a  ".trim() == "a")) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(("a" + "b").toUpperCase() == "AB")) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(("ab" + "c").length == 3)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kEq(l, r) { if (Duration.isDuration(l) && Duration.isDuration(r)) return l.toMillis() === r.toMillis(); if (DateTime.isDateTime(l) && DateTime.isDateTime(r)) return l.toMillis() === r.toMillis(); if (Array.isArray(l) && Array.isArray(r)) { if (l.length !== r.length) return false; for (let i = 0; i < l.length; i++) if (!kEq(l[i], r[i])) return false; return true; } if (typeof l === 'object' && typeof r === 'object' && l !== null && r !== null && !Array.isArray(l) && !Array.isArray(r)) { const keysL = Object.keys(l); const keysR = Object.keys(r); if (keysL.length !== keysR.length) return false; for (const key of keysL) if (!Object.prototype.hasOwnProperty.call(r, key) || !kEq(l[key], r[key])) return false; return true; } return l == r; } return (function() { if (!(kEq((["ab"][0] ?? null).toUpperCase(), "AB"))) throw new Error("Assertion failed"); return true; })(); })(null);
