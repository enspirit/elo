









->(_) { (raise "Assertion failed" unless 7.0.fdiv(2) == 3.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 1.0.fdiv(4) == 0.25; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 10.0.fdiv(4) == 2.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 3.0.fdiv(2) * 2 == 3; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 5.0.fdiv(2) == 2.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 1.0.fdiv(3) > 0.33; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_n = 2; 5.0.fdiv(v_n)) == 2.5; true) }.call(nil);
->(_) { def k_apply(f, *args); p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f; f.call(*args) end; def k_div(l, r); return l / r if ActiveSupport::Duration === l; return l.fdiv(r) if Integer === l && Integer === r; l / r end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_f = ->(v_x) { k_div(9.0, v_x) }; k_apply(v_f, 2)) == 4.5; true) }.call(nil);


->(_) { (raise "Assertion failed" unless 1.0 == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 2.0 + 1 == 3; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_neg(0.0) == 0; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 42.0 == 42; true) }.call(nil);


->(_) { (raise "Assertion failed" unless 2.0.round == 2; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (k_neg(3.0)).abs == 3; true) }.call(nil);
->(_) { (raise "Assertion failed" unless [2.0, 1].min == 1; true) }.call(nil);
