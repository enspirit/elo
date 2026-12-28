





->(_) { def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; (raise "Assertion failed" unless k_round_to(3.14159, 2) == 3.14; true) }.call(nil);
->(_) { def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; (raise "Assertion failed" unless k_round_to(3.14159, 4) == 3.1416; true) }.call(nil);
->(_) { def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; (raise "Assertion failed" unless k_round_to(2.5, 0) == 3; true) }.call(nil);
->(_) { def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; (raise "Assertion failed" unless k_round_to(0.797381, 4) == 0.7974; true) }.call(nil);
->(_) { def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; (raise "Assertion failed" unless k_round_to(271.6954, 2) == 271.7; true) }.call(nil);
->(_) { def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; (raise "Assertion failed" unless k_round_to(103.125, 2) == 103.13; true) }.call(nil);
->(_) { def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; (raise "Assertion failed" unless k_round_to(2.675, 2) == 2.68; true) }.call(nil);
->(_) { def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; (raise "Assertion failed" unless k_round_to(1.0.fdiv(3), 3) == 0.333; true) }.call(nil);
->(_) { def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; (raise "Assertion failed" unless k_round_to(123.456, 1) == 123.5; true) }.call(nil);
->(_) { def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; (raise "Assertion failed" unless k_round_to(123.456, 0) == 123; true) }.call(nil);


->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_round_to(k_neg(3.14159), 2) == k_neg(3.14); true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_round_to(k_neg(2.5), 0) == k_neg(3); true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_round_to(k_neg(0.125), 2) == k_neg(0.13); true) }.call(nil);


->(_) { def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; (raise "Assertion failed" unless k_round_to(42, 2) == 42; true) }.call(nil);
->(_) { def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; (raise "Assertion failed" unless k_round_to(7, 0) == 7; true) }.call(nil);
