





->(_) { (raise "Assertion failed" unless (10 - 8).to_f == 2; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (10 - 8).to_f.fdiv(4) == 0.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (2 + 3).to_f == 5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (2 * 3).to_f == 6; true) }.call(nil);
->(_) { def k_finite(x); p_raise('schema', nil, "expected a finite number, got #{x}") unless x.finite?; x end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_finite(7.5 - 0.5).to_i == 7; true) }.call(nil);
->(_) { def k_finite(x); p_raise('schema', nil, "expected a finite number, got #{x}") unless x.finite?; x end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_finite(3.2 + 3.3).to_i == 6; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (1 + 2).to_s == "3"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (10 - 8).to_s == "2"; true) }.call(nil);


->(_) { (raise "Assertion failed" unless 3.to_f == 3; true) }.call(nil);
->(_) { def k_finite(x); p_raise('schema', nil, "expected a finite number, got #{x}") unless x.finite?; x end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_finite(3.7).to_i == 3; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 42.to_s == "42"; true) }.call(nil);
->(_) { def k_duration(v); defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false end; def k_to_float(v); return v.to_f if Numeric === v; return v.strip.sub(/[.](?=[eE]|\z)/, '').to_f if String === v && v.strip.match?(/\A[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?\z/); raise p_err(".: expected Float, got #{String === v ? v.inspect : k_type_of(v)}", 'schema', '.', nil) end; def k_type_of(v); return 'Duration' if k_duration(v); return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false); case v; when nil then 'Null'; when Integer then 'Int'; when Float, Numeric then 'Float'; when true, false then 'Bool'; when String then 'String'; when Proc then 'Function'; when Array then 'List'; when Range then 'Interval'; when Hash then 'Tuple'; else 'Unknown' end; end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; (raise "Assertion failed" unless k_to_float("2.5") == 2.5; true) }.call(nil);
->(_) { def k_duration(v); defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false end; def k_int(v); return v if Integer === v; return v.to_i if Numeric === v && !k_duration(v) && v.finite?; return v.strip.to_i if String === v && v.match?(/\A\s*[+-]?[0-9]+\s*\z/); raise p_err(".: expected Int, got #{String === v ? v.inspect : k_type_of(v)}", 'schema', '.', nil) end; def k_type_of(v); return 'Duration' if k_duration(v); return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false); case v; when nil then 'Null'; when Integer then 'Int'; when Float, Numeric then 'Float'; when true, false then 'Bool'; when String then 'String'; when Proc then 'Function'; when Array then 'List'; when Range then 'Interval'; when Hash then 'Tuple'; else 'Unknown' end; end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; (raise "Assertion failed" unless k_int("42") == 42; true) }.call(nil);
