



->(_) { def k_bounded(n); raise "String length limit (1000000) exceeded; raise the limit maxStringLength of the compiler to allow larger strings" if n > 1000000 end; def k_cat(l, r); k_bounded(l.length + r.length); l + r end; (raise "Assertion failed" unless (v_s = "ab"; v_r = k_cat(v_s, "X"); v_s) == "ab"; true) }.call(nil);
->(_) { def k_bounded(n); raise "String length limit (1000000) exceeded; raise the limit maxStringLength of the compiler to allow larger strings" if n > 1000000 end; def k_cat(l, r); k_bounded(l.length + r.length); l + r end; (raise "Assertion failed" unless (v_s = "ab"; k_cat(v_s, "X")) == "abX"; true) }.call(nil);
