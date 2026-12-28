







->(_) { (raise "Assertion failed" unless 7.fdiv(2) == 3.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 1.fdiv(4) == 0.25; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 10.fdiv(4) == 2.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 1.fdiv(3) > 0.33; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 3.fdiv(2) * 2 == 3; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 100.fdiv(8) == 12.5; true) }.call(nil);
->(_) { def k_arg(v, *kinds); k = k_type_of(v); return v if kinds.include?(k); return v.to_i if k == 'Float' && kinds.include?('Int') && v.finite? && v == v.floor; k_refuse(kinds.join(' or '), v) end; def k_duration(v); defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false end; def k_neg(v); -(k_duration(v) ? v : k_arg(v, 'Int', 'Float')) end; def k_refuse(expected, v); p_raise('schema', nil, "expected #{expected}, got #{k_type_of(v)}") end; def k_type_of(v); return 'Duration' if k_duration(v); return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false); case v; when nil then 'Null'; when Integer then 'Int'; when Float, Numeric then 'Float'; when true, false then 'Bool'; when String then 'String'; when Proc then 'Function'; when Array then 'List'; when Range then 'Interval'; when Hash then 'Tuple'; else 'Unknown' end; end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_neg(7).fdiv(2) == k_neg(3.5); true) }.call(nil);
->(_) { (raise "Assertion failed" unless 0.fdiv(5) == 0; true) }.call(nil);


->(_) { (raise "Assertion failed" unless 7.0.fdiv(2) == 3.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 7.fdiv(2.0) == 3.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 7.5.fdiv(2.5) == 3; true) }.call(nil);


->(_) { (raise "Assertion failed" unless (v_n = 2; 7.fdiv(v_n)) == 3.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_a = 10; v_b = 4; v_a.fdiv(v_b)) == 2.5; true) }.call(nil);


->(_) { (raise "Assertion failed" unless (1 + 1).fdiv(4) == 0.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 24.fdiv(6.fdiv(2)) == 8; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (7.fdiv(2)).round == 4; true) }.call(nil);
