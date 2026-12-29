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
->(_) { def k_div(l, r); l = k_num(l); r = k_num(r); p_raise('schema', nil, 'division by zero') if (Integer === r || Float === r) && r == 0 && (k_duration(l) || k_pair(l, r) == 'Float'); return l / r if k_duration(l) && Numeric === r && k_finite(l.to_f / r); return l.fdiv(r) if k_pair(l, r) == 'Float'; k_no_operator('/', l, r) end; def k_duration(v); defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false end; def k_finite(x); p_raise('schema', nil, "expected a finite number, got #{x}") unless x.finite?; x end; def k_no_operator(op, l, r); p_raise('schema', nil, "#{k_type_of(l)} #{op} #{k_type_of(r)} is not an Elo operation") end; def k_num(v); Numeric === v && !(Integer === v) && !(Float === v) ? v.to_f : v end; def k_pair(l, r); a = k_type_of(l); b = k_type_of(r); a = 'Float' if a == 'Int'; b = 'Float' if b == 'Int'; a == b ? a : nil end; def k_type_of(v); return 'Duration' if k_duration(v); return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false); case v; when nil then 'Null'; when Integer then 'Int'; when Float, Numeric then 'Float'; when true, false then 'Bool'; when String then 'String'; when Proc then 'Function'; when Array then 'List'; when Range then 'Interval'; when Hash then 'Tuple'; else 'Unknown' end; end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_div(12, ((false) ? (3) : (4))) == 3; true) }.call(nil);
->(_) { def k_bounded(n); raise "String length limit (1000000) exceeded; raise the limit maxStringLength of the compiler to allow larger strings" if n > 1000000 end; def k_cat(l, r); k_bounded(l.length + r.length); l + r end; (raise "Assertion failed" unless k_cat("a", ((false) ? ("b") : ("c"))) == "ac"; true) }.call(nil);
->(_) { def k_arg(v, *kinds); v = k_num(v); k = k_type_of(v); return v if kinds.include?(k); return v.to_i if k == 'Float' && kinds.include?('Int') && v.finite? && v == v.floor; k_refuse(kinds.join(' or '), v) end; def k_duration(v); defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false end; def k_neg(v); -(k_duration(v) ? v : k_arg(v, 'Int', 'Float')) end; def k_num(v); Numeric === v && !(Integer === v) && !(Float === v) ? v.to_f : v end; def k_refuse(expected, v); p_raise('schema', nil, "expected #{expected}, got #{k_type_of(v)}") end; def k_type_of(v); return 'Duration' if k_duration(v); return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false); case v; when nil then 'Null'; when Integer then 'Int'; when Float, Numeric then 'Float'; when true, false then 'Bool'; when String then 'String'; when Proc then 'Function'; when Array then 'List'; when Range then 'Interval'; when Hash then 'Tuple'; else 'Unknown' end; end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_neg(((false) ? (3) : (4))) == k_neg(4); true) }.call(nil);
->(_) { (raise "Assertion failed" unless !((false) ? (true) : (false)); true) }.call(nil);
->(_) { (raise "Assertion failed" unless ((false) ? (1) : (2)) == 2 && ((true) ? (1) : (2)) == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ((false) ? (1) : (2)) + ((true) ? (10) : (20)) == 12; true) }.call(nil);
->(_) { def k_round_to(x, n); f = 10.0 ** n; return x unless (x * f).finite?; f == 0 ? 0.0 : (x * f).round.fdiv(f) end; (raise "Assertion failed" unless k_round_to(((false) ? (1.26) : (2.34)), 1) == 2.3; true) }.call(nil);
