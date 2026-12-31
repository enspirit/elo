->(_) { (raise "Assertion failed" unless "WORLD".downcase == "world"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless "MiXeD".downcase == "mixed"; true) }.call(nil);
Object.new.instance_eval { def k_bounded(n); raise "String length limit (1000000) exceeded; raise the limit maxStringLength of the compiler to allow larger strings" if n > 1000000 end; def k_cat(l, r); k_bounded(l.length + r.length); l + r end; ->(_) { (raise "Assertion failed" unless (k_cat(k_cat("HELLO", " "), "WORLD")).downcase == "hello world"; true) } }.call(nil);
