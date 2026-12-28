











->(_) { (raise "Assertion failed" unless 7 % 3 == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 9 % 3 == 0; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 0 % 5 == 0; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 1 % 5 == 1; true) }.call(nil);


->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_neg(7) % 3 == 2; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_neg(1) % 3 == 2; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_neg(3) % 3 == 0; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_neg(9) % 5 == 1; true) }.call(nil);


->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless 7 % k_neg(3) == k_neg(2); true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless 1 % k_neg(3) == k_neg(2); true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_neg(7) % k_neg(3) == k_neg(1); true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_neg(9) % k_neg(5) == k_neg(4); true) }.call(nil);


->(_) { (raise "Assertion failed" unless 7.5 % 2 == 1.5; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_neg(7.5) % 2 == 0.5; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless 7.5 % k_neg(2) == k_neg(0.5); true) }.call(nil);


->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_neg(1) % 7 == 6; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_neg(8) % 7 == 6; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (0 - 15) % 7 == 6; true) }.call(nil);


->(_) { (raise "Assertion failed" unless 7 % 3 + 10 == 11; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_neg(7) % 3 * 2 == 4; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_n = k_neg(7); v_n % 3) == 2; true) }.call(nil);
