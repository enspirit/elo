








(function(_) { return (function() { if (!(0.1 + 0.2 != 0.3)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(0.1 + 0.2 == 0.30000000000000004)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(0.1 * 3 == 0.30000000000000004)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(1.1 * 1.1 == 1.2100000000000002)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(0.7 + 0.1 == 0.7999999999999999)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { return (function() { if (!(2.5 / 0.1 == 25)) throw new Error("Assertion failed"); return true; })(); })(null);

(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(0.30000000000000004, 0.1) == 2.7755575615628914e-17)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(1000000.1, 0.7) == 0.40000000004015823)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(-7.5, 2) == 0.5)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(7.5, -2) == -0.5)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(10.0, 3) == 1.0)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(-1e-20, 1) == 1.0)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(-1e-20, -1) == -1e-20)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(7, 2.5) == 2.0)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(-7, 2.5) == 0.5)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(7, -2.5) == -0.5)) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') throw new Error("Modulo requires numeric operands"); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; } return (function() { if (!(kMod(-7, 3) == 2)) throw new Error("Assertion failed"); return true; })(); })(null);
