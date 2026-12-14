















->(_) { (raise "Assertion failed" unless -1e-20 % -1 == -1e-20; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 1e-20 % -1 == -1.0; true) }.call(nil);
->(_) { (raise "Assertion failed" unless -1e-20 % 1 == 1.0; true) }.call(nil);
->(_) { (raise "Assertion failed" unless -1e-17 % 3 == 3.0; true) }.call(nil);
->(_) { (raise "Assertion failed" unless -0.1 % 3 == 2.9; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 5.5 % -2 == -0.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 7.5 % 2 == 1.5; true) }.call(nil);


->(_) { def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(v_a, v_b) }; v_f.call(-1e-20, -1)) == -1e-20; true) }.call(nil);
->(_) { def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(v_a, v_b) }; v_f.call(1e-20, -1)) == -1.0; true) }.call(nil);
->(_) { def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(v_a, v_b) }; v_f.call(-1e-20, 1)) == 1.0; true) }.call(nil);
->(_) { def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(v_a, v_b) }; v_f.call(-1e-17, 3)) == 3.0; true) }.call(nil);
->(_) { def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(v_a, v_b) }; v_f.call(-7, 3)) == 2; true) }.call(nil);
->(_) { def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(v_a, v_b) }; v_f.call(7, -3)) == -2; true) }.call(nil);
