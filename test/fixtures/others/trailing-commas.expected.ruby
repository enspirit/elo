->(_) { (raise "Assertion failed" unless [1, 2, 3] == [1, 2, 3]; true) }.call(nil);
->(_) { (raise "Assertion failed" unless [1] == [1]; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 1, b: 2}) == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 1}) == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_x = 2; v_y = 3; v_x * v_y) == 6; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_x = 2; v_x * 2) == 4; true) }.call(nil);

