->(_) { (raise "Assertion failed" unless (v_class = 1; v_class) == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_def = 2; v_def) == 2; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_select = 3; v_select) == 3; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_order = 4; v_order) == 4; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_end = 5; v_end) == 5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_return = 6; v_return) == 6; true) }.call(nil);
Object.new.instance_eval { def k_plus(l, r); k_whole(l + r) end; def k_whole(n); return n unless Integer === n && n.bit_length >= 1024; p_raise('schema', nil, 'a whole number is one a float holds, of at most 1024 bits') if n.bit_length > 1024 || n.abs > ((1 << 53) - 1) << 971; n end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; ->(_) { (raise "Assertion failed" unless (v_lambda = 7; v_pass = k_plus(v_lambda, 1); v_pass) == 8; true) } }.call(nil);
