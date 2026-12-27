













->(_) { (raise "Assertion failed" unless -1e-20 % -1 == -1e-20; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 1e-20 % -1 == -1.0; true) }.call(nil);
->(_) { (raise "Assertion failed" unless -1e-20 % 1 == 1.0; true) }.call(nil);
->(_) { (raise "Assertion failed" unless -1e-17 % 3 == 3.0; true) }.call(nil);
->(_) { (raise "Assertion failed" unless -0.1 % 3 == 2.9; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 5.5 % -2 == -0.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 7.5 % 2 == 1.5; true) }.call(nil);


->(_) { def k_apply(f, *args); p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f; f.call(*args) end; def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(v_a, v_b) }; k_apply(v_f, -1e-20, -1)) == -1e-20; true) }.call(nil);
->(_) { def k_apply(f, *args); p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f; f.call(*args) end; def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(v_a, v_b) }; k_apply(v_f, 1e-20, -1)) == -1.0; true) }.call(nil);
->(_) { def k_apply(f, *args); p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f; f.call(*args) end; def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(v_a, v_b) }; k_apply(v_f, -1e-20, 1)) == 1.0; true) }.call(nil);
->(_) { def k_apply(f, *args); p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f; f.call(*args) end; def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(v_a, v_b) }; k_apply(v_f, -1e-17, 3)) == 3.0; true) }.call(nil);
->(_) { def k_apply(f, *args); p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f; f.call(*args) end; def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(v_a, v_b) }; k_apply(v_f, -7, 3)) == 2; true) }.call(nil);
->(_) { def k_apply(f, *args); p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f; f.call(*args) end; def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(v_a, v_b) }; k_apply(v_f, 7, -3)) == -2; true) }.call(nil);
