







->(_) { (raise "Assertion failed" unless 7.fdiv(2) == 3.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 1.fdiv(4) == 0.25; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 10.fdiv(4) == 2.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 1.fdiv(3) > 0.33; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 3.fdiv(2) * 2 == 3; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 100.fdiv(8) == 12.5; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_neg(7).fdiv(2) == k_neg(3.5); true) }.call(nil);
->(_) { (raise "Assertion failed" unless 0.fdiv(5) == 0; true) }.call(nil);


->(_) { (raise "Assertion failed" unless 7.0.fdiv(2) == 3.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 7.fdiv(2.0) == 3.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 7.5.fdiv(2.5) == 3; true) }.call(nil);


->(_) { (raise "Assertion failed" unless (v_n = 2; 7.fdiv(v_n)) == 3.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_a = 10; v_b = 4; v_a.fdiv(v_b)) == 2.5; true) }.call(nil);


->(_) { (raise "Assertion failed" unless (1 + 1).fdiv(4) == 0.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 24.fdiv(6.fdiv(2)) == 8; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (7.fdiv(2)).round == 4; true) }.call(nil);
