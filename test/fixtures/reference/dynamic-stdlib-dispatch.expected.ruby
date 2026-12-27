
















->(_) { (raise "Assertion failed" unless (v_f = ->(v_s) { v_s.strip }; v_f.call("  a  ")) == "a"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_s) { v_s.lstrip }; v_f.call("  a")) == "a"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_s) { v_s.rstrip }; v_f.call("a  ")) == "a"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_s) { v_s.empty? }; v_f.call("")) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_s) { v_s.strip.empty? }; v_f.call("  ")) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_s) { v_s.concat("b") }; v_f.call("a")) == "ab"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_s) { v_s.start_with?("ab") }; v_f.call("abc")) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_s) { v_s.end_with?("bc") }; v_f.call("abc")) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_s) { v_s.index("b") }; v_f.call("abc")) == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_s) { v_s.split(",") }; v_f.call("a,b")) == ["a", "b"]; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_s) { v_s[1, 2] }; v_f.call("abcd")) == "bc"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_s) { v_s[1...3] }; v_f.call("abcd")) == "bc"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_s) { v_s.sub("a") { "z" } }; v_f.call("aba")) == "zba"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_s) { v_s.gsub("a") { "z" } }; v_f.call("aba")) == "zbz"; true) }.call(nil);
->(_) { def k_pad(s, n, p, at_start); raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if n > 10000000; at_start ? s.rjust(n, p) : s.ljust(n, p) end; (raise "Assertion failed" unless (v_f = ->(v_s) { k_pad(v_s, 3, "0", true) }; v_f.call("7")) == "007"; true) }.call(nil);
->(_) { def k_pad(s, n, p, at_start); raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if n > 10000000; at_start ? s.rjust(n, p) : s.ljust(n, p) end; (raise "Assertion failed" unless (v_f = ->(v_s) { k_pad(v_s, 3, "0", false) }; v_f.call("7")) == "700"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_s) { (->(o) { o.is_a?(Hash) ? o[:n] : nil }).call((->(s) { _m = s.is_a?(String) ? s.match(/id=(.*)$/) : nil; _m ? {n: _m[1]} : {n: nil} }).call(v_s)) }; v_f.call("id=42")) == "42"; true) }.call(nil);


->(_) { def k_mul(l, r); raise "Array multiplication is not supported" if Array === l || Array === r; return k_str_mul(l, r) if String === l && Integer === r; return k_str_mul(r, l) if String === r && Integer === l; l * r end; def k_proc(f); raise "Expected a function, got #{f.class}" unless Proc === f; f end; def k_str_mul(s, n); return '' if n <= 0; raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if s.length * n > 10000000; s * n end; (raise "Assertion failed" unless (v_f = ->(v_xs) { v_xs.map(&k_proc(->(v_x) { k_mul(v_x, 2) })) }; v_f.call([1, 2])) == [2, 4]; true) }.call(nil);
->(_) { def k_proc(f); raise "Expected a function, got #{f.class}" unless Proc === f; f end; (raise "Assertion failed" unless (v_f = ->(v_xs) { v_xs.select(&k_proc(->(v_x) { v_x > 1 })) }; v_f.call([1, 2])) == [2]; true) }.call(nil);
->(_) { def k_proc(f); raise "Expected a function, got #{f.class}" unless Proc === f; f end; (raise "Assertion failed" unless (v_f = ->(v_xs) { v_xs.all?(&k_proc(->(v_x) { v_x > 0 })) }; v_f.call([1, 2])) == true; true) }.call(nil);
->(_) { def k_proc(f); raise "Expected a function, got #{f.class}" unless Proc === f; f end; (raise "Assertion failed" unless (v_f = ->(v_xs) { v_xs.any?(&k_proc(->(v_x) { v_x > 1 })) }; v_f.call([1, 2])) == true; true) }.call(nil);
->(_) { def k_proc(f); raise "Expected a function, got #{f.class}" unless Proc === f; f end; (raise "Assertion failed" unless (v_f = ->(v_xs) { v_xs.find(&k_proc(->(v_x) { v_x > 1 })) }; v_f.call([1, 2])) == 2; true) }.call(nil);
->(_) { def k_proc(f); raise "Expected a function, got #{f.class}" unless Proc === f; f end; (raise "Assertion failed" unless (v_f = ->(v_xs) { v_xs.sort_by(&k_proc(->(v_x) { -v_x })) }; v_f.call([1, 2])) == [2, 1]; true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; def k_proc(f); raise "Expected a function, got #{f.class}" unless Proc === f; f end; (raise "Assertion failed" unless (v_f = ->(v_xs) { v_xs.reduce(0, &k_proc(->(v_a, v_x) { k_add(v_a, v_x) })) }; v_f.call([1, 2])) == 3; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_xs) { v_xs.join("-") }; v_f.call(["a", "b"])) == "a-b"; true) }.call(nil);


->(_) { (raise "Assertion failed" unless (v_f = ->(v_b) { !v_b }; v_f.call(false)) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_n) { +v_n }; v_f.call(3)) == 3; true) }.call(nil);
->(_) { def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; (raise "Assertion failed" unless (v_f = ->(v_x) { k_round_to(v_x, 1) }; v_f.call(1.25)) == 1.3; true) }.call(nil);


->(_) { (raise "Assertion failed" unless "  a  ".strip == "a"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless "  ".strip.empty? == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless "a".concat("b") == "ab"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless "abc".index("b") == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless "abcd"[1, 2] == "bc"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless "aba".gsub("a") { "z" } == "zbz"; true) }.call(nil);
->(_) { def k_pad(s, n, p, at_start); raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if n > 10000000; at_start ? s.rjust(n, p) : s.ljust(n, p) end; (raise "Assertion failed" unless k_pad("7", 3, "0", true) == "007"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:n] : nil }).call((->(s) { _m = s.is_a?(String) ? s.match(/id=(.*)$/) : nil; _m ? {n: _m[1]} : {n: nil} }).call("id=42")) == "42"; true) }.call(nil);
->(_) { def k_mul(l, r); raise "Array multiplication is not supported" if Array === l || Array === r; return k_str_mul(l, r) if String === l && Integer === r; return k_str_mul(r, l) if String === r && Integer === l; l * r end; def k_proc(f); raise "Expected a function, got #{f.class}" unless Proc === f; f end; def k_str_mul(s, n); return '' if n <= 0; raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if s.length * n > 10000000; s * n end; (raise "Assertion failed" unless [1, 2].map(&k_proc(->(v_x) { k_mul(v_x, 2) })) == [2, 4]; true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; def k_proc(f); raise "Expected a function, got #{f.class}" unless Proc === f; f end; (raise "Assertion failed" unless [1, 2].reduce(0, &k_proc(->(v_a, v_x) { k_add(v_a, v_x) })) == 3; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ["a", "b"].join("-") == "a-b"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless !false == true; true) }.call(nil);
->(_) { def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; (raise "Assertion failed" unless k_round_to(1.25, 1) == 1.3; true) }.call(nil);
