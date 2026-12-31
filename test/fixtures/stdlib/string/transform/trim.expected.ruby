->(_) { (raise "Assertion failed" unless "  hello  ".strip == "hello"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless "no spaces".strip == "no spaces"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless "   ".strip == ""; true) }.call(nil);
Object.new.instance_eval { def k_bounded(n); raise "String length limit (1000000) exceeded; raise the limit maxStringLength of the compiler to allow larger strings" if n > 1000000 end; def k_cat(l, r); k_bounded(l.length + r.length); l + r end; ->(_) { (raise "Assertion failed" unless (k_cat(" hello ", " world ")).strip == "hello  world"; true) } }.call(nil);
