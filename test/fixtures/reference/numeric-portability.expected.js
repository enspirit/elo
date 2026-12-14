












(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(-987654321, 2147483647) == 1159829326)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(-9007199254740991, 2147483647) == 2143289344)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(9007199254740991, 46341) == 7438)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(2147483646 * 40503, 2147483647) == 2147443144)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(46339 * 46340 + 2147483646, 2147483647) == 2147349259)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { return (function() { if (!(Math.floor(9007199254740991 / 2147483647) == 4194304)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(Math.floor(-0.5) == -1)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function kPow(l, r) { if (Number.isInteger(l) && Number.isInteger(r) && r > 1 && Math.abs(l) > 1 && r * Math.log2(Math.abs(l)) > 10000000) throw new Error("Exponentiation result exceeds the size limit (10000000 bits); raise ELO_MAX_STRING_LENGTH to allow larger results"); return Math.pow(l, r); } return (function() { if (!(kPow(2, 0.5) == 1.4142135623730951)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kPow(l, r) { if (Number.isInteger(l) && Number.isInteger(r) && r > 1 && Math.abs(l) > 1 && r * Math.log2(Math.abs(l)) > 10000000) throw new Error("Exponentiation result exceeds the size limit (10000000 bits); raise ELO_MAX_STRING_LENGTH to allow larger results"); return Math.pow(l, r); } return (function() { if (!(kPow(12345.678, 0.5) == 111.11110655555547)) throw new Error("Assertion failed"); return true; })(); })(null);
