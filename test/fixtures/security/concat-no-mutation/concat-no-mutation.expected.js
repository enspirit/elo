



(function(_) { function kBounded(n) { if (n > 1000000) throw new Error("String length limit (1000000) exceeded; raise the limit maxStringLength of the compiler to allow larger strings"); } function kCat(l, r) { kBounded(l.length + r.length); return typeof l === 'string' ? l + r : l.concat(r); } return (function() { if (!((() => { const v_s = "ab"; const v_r = kCat(v_s, "X"); return v_s; })() == "ab")) throw new Error("Assertion failed"); return true; })(); })(null);
(function(_) { function kBounded(n) { if (n > 1000000) throw new Error("String length limit (1000000) exceeded; raise the limit maxStringLength of the compiler to allow larger strings"); } function kCat(l, r) { kBounded(l.length + r.length); return typeof l === 'string' ? l + r : l.concat(r); } return (function() { if (!((() => { const v_s = "ab"; return kCat(v_s, "X"); })() == "abX")) throw new Error("Assertion failed"); return true; })(); })(null);
