














->(_) { def k_arg(v, *kinds); k = k_type_of(v); return v if kinds.include?(k); return v.to_i if k == 'Float' && kinds.include?('Int') && v.finite? && v == v.floor; k_refuse(kinds.join(' or '), v) end; def k_duration(v); defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false end; def k_refuse(expected, v); p_raise('schema', nil, "expected #{expected}, got #{k_type_of(v)}") end; def k_type_of(v); return 'Duration' if k_duration(v); return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false); case v; when nil then 'Null'; when Integer then 'Int'; when Float, Numeric then 'Float'; when true, false then 'Bool'; when String then 'String'; when Proc then 'Function'; when Array then 'List'; when Range then 'Interval'; when Hash then 'Tuple'; else 'Unknown' end; end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_arg((->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({__proto__: 1, a: 2}), 'Int') == 2; true) }.call(nil);
->(_) { def k_arg(v, *kinds); k = k_type_of(v); return v if kinds.include?(k); return v.to_i if k == 'Float' && kinds.include?('Int') && v.finite? && v == v.floor; k_refuse(kinds.join(' or '), v) end; def k_duration(v); defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false end; def k_refuse(expected, v); p_raise('schema', nil, "expected #{expected}, got #{k_type_of(v)}") end; def k_type_of(v); return 'Duration' if k_duration(v); return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false); case v; when nil then 'Null'; when Integer then 'Int'; when Float, Numeric then 'Float'; when true, false then 'Bool'; when String then 'String'; when Proc then 'Function'; when Array then 'List'; when Range then 'Interval'; when Hash then 'Tuple'; else 'Unknown' end; end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_arg((->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 2, __proto__: 1}), 'Int') == 2; true) }.call(nil);
->(_) { (raise "Assertion failed" unless !({__proto__: 1}).nil? == true; true) }.call(nil);
->(_) { def k_arg(v, *kinds); k = k_type_of(v); return v if kinds.include?(k); return v.to_i if k == 'Float' && kinds.include?('Int') && v.finite? && v == v.floor; k_refuse(kinds.join(' or '), v) end; def k_duration(v); defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false end; def k_refuse(expected, v); p_raise('schema', nil, "expected #{expected}, got #{k_type_of(v)}") end; def k_type_of(v); return 'Duration' if k_duration(v); return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false); case v; when nil then 'Null'; when Integer then 'Int'; when Float, Numeric then 'Float'; when true, false then 'Bool'; when String then 'String'; when Proc then 'Function'; when Array then 'List'; when Range then 'Interval'; when Hash then 'Tuple'; else 'Unknown' end; end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_arg((->(o) { o.is_a?(Hash) ? o[:b] : nil }).call((->(o) { o.is_a?(Hash) ? o[:x] : nil }).call({x: {__proto__: 1, b: 3}})), 'Int') == 3; true) }.call(nil);
