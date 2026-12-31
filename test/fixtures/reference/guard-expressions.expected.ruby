
Object.new.instance_eval { def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; ->(_) { (raise "Assertion failed" unless (p_raise('guard', nil, "guard failed") unless true; 42) == 42; true) } }.call(nil);


Object.new.instance_eval { def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; ->(_) { (raise "Assertion failed" unless (p_raise('guard', nil, "guard failed") unless 5 > 3; 100) == 100; true) } }.call(nil);


Object.new.instance_eval { def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; ->(_) { (raise "Assertion failed" unless (p_raise('guard', "positive", "guard 'positive' failed") unless 10 > 0; 10) == 10; true) } }.call(nil);


Object.new.instance_eval { def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; ->(_) { (raise "Assertion failed" unless (p_raise('guard', "value must be positive", "value must be positive") unless 7 > 0; 7) == 7; true) } }.call(nil);


Object.new.instance_eval { def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; ->(_) { (raise "Assertion failed" unless (p_raise('guard', nil, "guard failed") unless 10 > 0; p_raise('guard', nil, "guard failed") unless 10 < 100; 10) == 10; true) } }.call(nil);


Object.new.instance_eval { def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; ->(_) { (raise "Assertion failed" unless (p_raise('guard', "positive", "guard 'positive' failed") unless 5 > 0; p_raise('guard', "small", "guard 'small' failed") unless 5 < 10; 5) == 5; true) } }.call(nil);


Object.new.instance_eval { def k_times(l, r); p_raise('schema', nil, 'a whole number is one a float holds, of at most 1024 bits') if Integer === l && Integer === r && l.bit_length + r.bit_length > 1025; k_whole(l * r) end; def k_whole(n); return n unless Integer === n && n.bit_length >= 1024; p_raise('schema', nil, 'a whole number is one a float holds, of at most 1024 bits') if n.bit_length > 1024 || n.abs > ((1 << 53) - 1) << 971; n end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; ->(_) { (raise "Assertion failed" unless (v_x = 5; (p_raise('guard', nil, "guard failed") unless v_x > 0; k_times(v_x, 2))) == 10; true) } }.call(nil);


Object.new.instance_eval { def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; ->(_) { (raise "Assertion failed" unless (p_raise('check', nil, "check failed") unless true; 99) == 99; true) } }.call(nil);


Object.new.instance_eval { def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; ->(_) { (raise "Assertion failed" unless (p_raise('check', "valid", "check 'valid' failed") unless 3 > 0; 3) == 3; true) } }.call(nil);


Object.new.instance_eval { def k_plus(l, r); k_whole(l + r) end; def k_whole(n); return n unless Integer === n && n.bit_length >= 1024; p_raise('schema', nil, 'a whole number is one a float holds, of at most 1024 bits') if n.bit_length > 1024 || n.abs > ((1 << 53) - 1) << 971; n end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; ->(_) { (raise "Assertion failed" unless (v_x = 10; (p_raise('check', nil, "check failed") unless v_x > 0; k_plus(v_x, 5))) == 15; true) } }.call(nil);


Object.new.instance_eval { def k_plus(l, r); k_whole(l + r) end; def k_whole(n); return n unless Integer === n && n.bit_length >= 1024; p_raise('schema', nil, 'a whole number is one a float holds, of at most 1024 bits') if n.bit_length > 1024 || n.abs > ((1 << 53) - 1) << 971; n end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; ->(_) { (raise "Assertion failed" unless (p_raise('guard', nil, "guard failed") unless 1 > 0; (v_x = 10; v_y = 20; k_plus(v_x, v_y))) == 30; true) } }.call(nil);


Object.new.instance_eval { def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; ->(_) { (raise "Assertion failed" unless (p_raise('guard', nil, "guard failed") unless true; (p_raise('guard', nil, "guard failed") unless true; 7)) == 7; true) } }.call(nil);


Object.new.instance_eval { def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; ->(_) { (raise "Assertion failed" unless (p_raise('guard', nil, "guard failed") unless true; ((true) ? (1) : (2))) == 1; true) } }.call(nil);

