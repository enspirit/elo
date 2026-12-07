












->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 1}) == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 1}) != 2; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 1.5}) == 1.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 1.0}) == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: true}) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: false}) != true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: "x"}) == "x"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: Date.parse("2024-01-15")}) == Date.parse("2024-01-15"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: DateTime.parse("2024-01-15T10:30:00Z")}) == DateTime.parse("2024-01-15T10:30:00Z"); true) }.call(nil);


->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 1}) + 1 == 2; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 7}) - 2 == 5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 3}) * 3 == 9; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 10}).fdiv(4) == 2.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 1, b: 2}) + (->(o) { o.is_a?(Hash) ? o[:b] : nil }).call({a: 1, b: 2}) == 3; true) }.call(nil);


->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: "x", b: "y"}) + (->(o) { o.is_a?(Hash) ? o[:b] : nil }).call({a: "x", b: "y"}) == "xy"; true) }.call(nil);


->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 10}) > 9; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 10}) >= 10; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 10}) < 11; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 1, b: 2}) < (->(o) { o.is_a?(Hash) ? o[:b] : nil }).call({a: 1, b: 2}); true) }.call(nil);

->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: "a", b: "b"}) < (->(o) { o.is_a?(Hash) ? o[:b] : nil }).call({a: "a", b: "b"}); true) }.call(nil);




->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: "x"}).upcase == "X"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: " x "}).strip == "x"; true) }.call(nil);


->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; (->(o) { o.is_a?(Hash) ? o[:n] : nil }).call(v_o)) == 10; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; (->(o) { o.is_a?(Hash) ? o[:n] : nil }).call(v_o) + 5) == 15; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {x: "12"}; (->(s) { Integer(s, 10) rescue raise ".: expected Int, got #{s.inspect}" }).call(->() { v = (->(o) { o.is_a?(Hash) ? o[:x] : nil }).call(v_o); return v unless v.nil?; 0 }.call)) == 12; true) }.call(nil);






->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; v_n = (->(o) { o.is_a?(Hash) ? o[:n] : nil }).call(v_o); v_n) == 10; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; v_n = (->(o) { o.is_a?(Hash) ? o[:n] : nil }).call(v_o); v_n + 5) == 15; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; v_n = (->(o) { o.is_a?(Hash) ? o[:n] : nil }).call(v_o); v_m = v_n; v_m * 2) == 20; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; v_n = (->(o) { o.is_a?(Hash) ? o[:n] : nil }).call(v_o); v_m = v_n; v_m > 9) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {f: 1.5}; v_f = (->(o) { o.is_a?(Hash) ? o[:f] : nil }).call(v_o); v_f) == 1.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {b: true}; v_b = (->(o) { o.is_a?(Hash) ? o[:b] : nil }).call(v_o); v_b) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {d: Date.parse("2024-01-15")}; v_d = (->(o) { o.is_a?(Hash) ? o[:d] : nil }).call(v_o); v_d) == Date.parse("2024-01-15"); true) }.call(nil);

->(_) { (raise "Assertion failed" unless (v_o = {s: "x"}; v_s = (->(o) { o.is_a?(Hash) ? o[:s] : nil }).call(v_o); v_s + "-a") == "x-a"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {s: "a", t: "b"}; v_s = (->(o) { o.is_a?(Hash) ? o[:s] : nil }).call(v_o); v_t = (->(o) { o.is_a?(Hash) ? o[:t] : nil }).call(v_o); v_s < v_t) == true; true) }.call(nil);
