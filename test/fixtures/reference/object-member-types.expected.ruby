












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
->(_) { def k_duration(v); defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false end; def k_int(v); return v if Integer === v; return v.to_i if Numeric === v && !k_duration(v) && v.finite?; return v.strip.to_i if String === v && v.match?(/\A\s*[+-]?[0-9]+\s*\z/); raise p_err(".: expected Int, got #{String === v ? v.inspect : k_type_of(v)}", 'schema', '.', nil) end; def k_type_of(v); return 'Duration' if k_duration(v); return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false); case v; when nil then 'Null'; when Integer then 'Int'; when Float, Numeric then 'Float'; when true, false then 'Bool'; when String then 'String'; when Proc then 'Function'; when Array then 'List'; when Range then 'Interval'; when Hash then 'Tuple'; else 'Unknown' end; end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; (raise "Assertion failed" unless (v_o = {x: "12"}; k_int(->() { v = (->(o) { o.is_a?(Hash) ? o[:x] : nil }).call(v_o); return v unless v.nil?; 0 }.call)) == 12; true) }.call(nil);






->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; v_n = (->(o) { o.is_a?(Hash) ? o[:n] : nil }).call(v_o); v_n) == 10; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; v_n = (->(o) { o.is_a?(Hash) ? o[:n] : nil }).call(v_o); v_n + 5) == 15; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; v_n = (->(o) { o.is_a?(Hash) ? o[:n] : nil }).call(v_o); v_m = v_n; v_m * 2) == 20; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; v_n = (->(o) { o.is_a?(Hash) ? o[:n] : nil }).call(v_o); v_m = v_n; v_m > 9) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {f: 1.5}; v_f = (->(o) { o.is_a?(Hash) ? o[:f] : nil }).call(v_o); v_f) == 1.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {b: true}; v_b = (->(o) { o.is_a?(Hash) ? o[:b] : nil }).call(v_o); v_b) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {d: Date.parse("2024-01-15")}; v_d = (->(o) { o.is_a?(Hash) ? o[:d] : nil }).call(v_o); v_d) == Date.parse("2024-01-15"); true) }.call(nil);

->(_) { (raise "Assertion failed" unless (v_o = {s: "x"}; v_s = (->(o) { o.is_a?(Hash) ? o[:s] : nil }).call(v_o); v_s + "-a") == "x-a"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {s: "a", t: "b"}; v_s = (->(o) { o.is_a?(Hash) ? o[:s] : nil }).call(v_o); v_t = (->(o) { o.is_a?(Hash) ? o[:t] : nil }).call(v_o); v_s < v_t) == true; true) }.call(nil);
