

















->(_) { (raise "Assertion failed" unless (v_i = 1; (->(a, i) { i >= 0 && i < a.length ? a[i] : nil }).call([10, 20, 30], v_i)) == 20; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_i = 2; (->(a, i) { i >= 0 && i < a.length ? a[i] : nil }).call(["a", "b", "c"], v_i)) == "c"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_i = 1; (->(a, i) { i >= 0 && i < a.length ? a[i] : nil }).call([10, 20, 30], v_i + 1)) == 30; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_i = 99; ((->(a, i) { i >= 0 && i < a.length ? a[i] : nil }).call([10, 20, 30], v_i)).nil?) == true; true) }.call(nil);



->(_) { (raise "Assertion failed" unless (v_f = ->(v_xs, v_i) { (->(a, i) { a.is_a?(Array) && i.is_a?(Integer) && i >= 0 && i < a.length ? a[i] : nil }).call(v_xs, v_i) }; v_f.call([10, 20, 30], 2)) == 30; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_xs, v_i) { (->(a, i) { a.is_a?(Array) && i.is_a?(Integer) && i >= 0 && i < a.length ? a[i] : nil }).call(v_xs, v_i) }; v_f.call(["a", "b"], 0)) == "a"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_xs, v_i) { ((->(a, i) { a.is_a?(Array) && i.is_a?(Integer) && i >= 0 && i < a.length ? a[i] : nil }).call(v_xs, v_i)).nil? }; v_f.call([10, 20], 99)) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_i) { (->(a, i) { a.is_a?(Array) && i.is_a?(Integer) && i >= 0 && i < a.length ? a[i] : nil }).call([10, 20, 30], v_i) }; v_f.call(1)) == 20; true) }.call(nil);


->(_) { (raise "Assertion failed" unless (v_f = ->(v_xs, v_i) { ((->(a, i) { a.is_a?(Array) && i.is_a?(Integer) && i >= 0 && i < a.length ? a[i] : nil }).call(v_xs, v_i)).nil? }; v_f.call([10, 20], -1)) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_i = -1; ((->(a, i) { i >= 0 && i < a.length ? a[i] : nil }).call([10, 20], v_i)).nil?) == true; true) }.call(nil);
