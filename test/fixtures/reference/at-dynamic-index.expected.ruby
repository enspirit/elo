

















->(_) { (raise "Assertion failed" unless (v_i = 1; (->(a, i) { i >= 0 && i < a.length ? a[i] : nil }).call([10, 20, 30], v_i)) == 20; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_i = 2; (->(a, i) { i >= 0 && i < a.length ? a[i] : nil }).call(["a", "b", "c"], v_i)) == "c"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_i = 1; (->(a, i) { i >= 0 && i < a.length ? a[i] : nil }).call([10, 20, 30], v_i + 1)) == 30; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_i = 99; ((->(a, i) { i >= 0 && i < a.length ? a[i] : nil }).call([10, 20, 30], v_i)).nil?) == true; true) }.call(nil);



->(_) { def k_apply(f, *args); p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f; f.call(*args) end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_f = ->(v_xs, v_i) { (->(a, i) { a.is_a?(Array) && i.is_a?(Integer) && i >= 0 && i < a.length ? a[i] : nil }).call(v_xs, v_i) }; k_apply(v_f, [10, 20, 30], 2)) == 30; true) }.call(nil);
->(_) { def k_apply(f, *args); p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f; f.call(*args) end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_f = ->(v_xs, v_i) { (->(a, i) { a.is_a?(Array) && i.is_a?(Integer) && i >= 0 && i < a.length ? a[i] : nil }).call(v_xs, v_i) }; k_apply(v_f, ["a", "b"], 0)) == "a"; true) }.call(nil);
->(_) { def k_apply(f, *args); p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f; f.call(*args) end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_f = ->(v_xs, v_i) { ((->(a, i) { a.is_a?(Array) && i.is_a?(Integer) && i >= 0 && i < a.length ? a[i] : nil }).call(v_xs, v_i)).nil? }; k_apply(v_f, [10, 20], 99)) == true; true) }.call(nil);
->(_) { def k_apply(f, *args); p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f; f.call(*args) end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_f = ->(v_i) { (->(a, i) { a.is_a?(Array) && i.is_a?(Integer) && i >= 0 && i < a.length ? a[i] : nil }).call([10, 20, 30], v_i) }; k_apply(v_f, 1)) == 20; true) }.call(nil);


->(_) { def k_apply(f, *args); p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f; f.call(*args) end; def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_f = ->(v_xs, v_i) { ((->(a, i) { a.is_a?(Array) && i.is_a?(Integer) && i >= 0 && i < a.length ? a[i] : nil }).call(v_xs, v_i)).nil? }; k_apply(v_f, [10, 20], k_neg(1))) == true; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_i = k_neg(1); ((->(a, i) { i >= 0 && i < a.length ? a[i] : nil }).call([10, 20], v_i)).nil?) == true; true) }.call(nil);
