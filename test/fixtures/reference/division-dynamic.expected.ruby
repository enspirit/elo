






->(_) { def k_div(l, r); return l / r if ActiveSupport::Duration === l; return l.fdiv(r) if Integer === l && Integer === r; l / r end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_div(v_a, v_b) }; v_f.call(7, 2)) == 3.5; true) }.call(nil);
->(_) { def k_div(l, r); return l / r if ActiveSupport::Duration === l; return l.fdiv(r) if Integer === l && Integer === r; l / r end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_div(v_a, v_b) }; v_f.call(1, 4)) == 0.25; true) }.call(nil);
->(_) { def k_div(l, r); return l / r if ActiveSupport::Duration === l; return l.fdiv(r) if Integer === l && Integer === r; l / r end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_div(v_a, v_b) }; v_f.call(7.5, 2.5)) == 3; true) }.call(nil);
->(_) { def k_div(l, r); return l / r if ActiveSupport::Duration === l; return l.fdiv(r) if Integer === l && Integer === r; l / r end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_div(v_a, v_b) }; v_f.call(10, 4)) == 2.5; true) }.call(nil);
->(_) { def k_div(l, r); return l / r if ActiveSupport::Duration === l; return l.fdiv(r) if Integer === l && Integer === r; l / r end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_div(v_a, v_b) }; v_f.call(-7, 2)) == -3.5; true) }.call(nil);


->(_) { (raise "Assertion failed" unless 7.fdiv(2) == 3.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 1.fdiv(4) == 0.25; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 7.5.fdiv(2.5) == 3; true) }.call(nil);
