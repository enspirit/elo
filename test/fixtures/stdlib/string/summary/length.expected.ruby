->(_) { (raise "Assertion failed" unless "hello".length == 5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless "".length == 0; true) }.call(nil);
->(_) { (raise "Assertion failed" unless "abc def".length == 7; true) }.call(nil);
Object.new.instance_eval { def k_bounded(n); raise "String length limit (1000000) exceeded; raise the limit maxStringLength of the compiler to allow larger strings" if n > 1000000 end; def k_cat(l, r); k_bounded(l.length + r.length); l + r end; ->(_) { (raise "Assertion failed" unless (k_cat("ab", "cd")).length == 4; true) } }.call(nil);
