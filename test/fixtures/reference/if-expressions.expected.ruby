->(_) { (raise "Assertion failed" unless ((true) ? (1) : (2)) == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ((5 > 3) ? ("yes") : ("no")) == "yes"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ((1 > 2) ? ("a") : (((2 > 1) ? ("b") : ("c")))) == "b"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ((10 > 5) ? (100 + 1) : (200 - 1)) == 101; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_x = 10; ((v_x > 5) ? ("big") : ("small"))) == "big"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ((true) ? ((v_x = 1; v_x + 1)) : ((v_y = 2; v_y + 2))) == 2; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ((true && true) ? (1) : (0)) == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ((true) ? (true) : (false)); true) }.call(nil);
->(_) { (raise "Assertion failed" unless ((5 > 3) ? (10 == 10) : (false)); true) }.call(nil);




->(_) { (raise "Assertion failed" unless 1 + ((true) ? (10) : (20)) == 11; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 1 + ((false) ? (10) : (20)) == 21; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ((true) ? (10) : (20)) + 1 == 11; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ((false) ? (10) : (20)) + 1 == 21; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 2 * ((false) ? (3) : (4)) == 8; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ((false) ? (3) : (4)) * 2 == 8; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 10 - ((false) ? (3) : (4)) == 6; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 12.fdiv(((false) ? (3) : (4))) == 3; true) }.call(nil);
->(_) { (raise "Assertion failed" unless "a" + ((false) ? ("b") : ("c")) == "ac"; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_neg(((false) ? (3) : (4))) == k_neg(4); true) }.call(nil);
->(_) { (raise "Assertion failed" unless !((false) ? (true) : (false)); true) }.call(nil);
->(_) { (raise "Assertion failed" unless ((false) ? (1) : (2)) == 2 && ((true) ? (1) : (2)) == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ((false) ? (1) : (2)) + ((true) ? (10) : (20)) == 12; true) }.call(nil);
->(_) { def k_round_to(x, n); f = 10.0 ** n; (x * f).round.fdiv(f) end; (raise "Assertion failed" unless k_round_to(((false) ? (1.26) : (2.34)), 1) == 2.3; true) }.call(nil);
