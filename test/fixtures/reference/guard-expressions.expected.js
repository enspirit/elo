
(function(_) { function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!((() => { if (!(true)) pRaise("guard", null, "guard failed"); return 42; })() == 42)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!((() => { if (!(5 > 3)) pRaise("guard", null, "guard failed"); return 100; })() == 100)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!((() => { if (!(10 > 0)) pRaise("guard", "positive", "guard 'positive' failed"); return 10; })() == 10)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!((() => { if (!(7 > 0)) pRaise("guard", "value must be positive", "value must be positive"); return 7; })() == 7)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!((() => { if (!(10 > 0)) pRaise("guard", null, "guard failed"); if (!(10 < 100)) pRaise("guard", null, "guard failed"); return 10; })() == 10)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!((() => { if (!(5 > 0)) pRaise("guard", "positive", "guard 'positive' failed"); if (!(5 < 10)) pRaise("guard", "small", "guard 'small' failed"); return 5; })() == 5)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!((() => { const v_x = 5; return (() => { if (!(v_x > 0)) pRaise("guard", null, "guard failed"); return v_x * 2; })(); })() == 10)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!((() => { if (!(true)) pRaise("check", null, "check failed"); return 99; })() == 99)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!((() => { if (!(3 > 0)) pRaise("check", "valid", "check 'valid' failed"); return 3; })() == 3)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!((() => { const v_x = 10; return (() => { if (!(v_x > 0)) pRaise("check", null, "check failed"); return v_x + 5; })(); })() == 15)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!((() => { if (!(1 > 0)) pRaise("guard", null, "guard failed"); return (() => { const v_x = 10; const v_y = 20; return v_x + v_y; })(); })() == 30)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!((() => { if (!(true)) pRaise("guard", null, "guard failed"); return (() => { if (!(true)) pRaise("guard", null, "guard failed"); return 7; })(); })() == 7)) throw new Error("Assertion failed"); return true; })(); })(null);


(function(_) { function pRaise(k, l, m) { const e = new Error(m); e.kind = k; if (l) e.label = l; throw e; } return (function() { if (!((() => { if (!(true)) pRaise("guard", null, "guard failed"); return ((true) ? (1) : (2)); })() == 1)) throw new Error("Assertion failed"); return true; })(); })(null);

