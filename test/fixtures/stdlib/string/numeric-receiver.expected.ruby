






->(_) { (raise "Assertion failed" unless "ab".upcase == "AB"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless "AB".downcase == "ab"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless "abc".length == 3; true) }.call(nil);
->(_) { (raise "Assertion failed" unless "  a  ".strip == "a"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ("a" + "b").upcase == "AB"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ("ab" + "c").length == 3; true) }.call(nil);
->(_) { def k_arg(v, *kinds); v = k_num(v); k = k_type_of(v); return v if kinds.include?(k); return v.to_i if k == 'Float' && kinds.include?('Int') && v.finite? && v == v.floor; k_refuse(kinds.join(' or '), v) end; def k_duration(v); defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false end; def k_eq(l, r, w = [0]); k_walk(w); k = k_pair(l, r); return false if k.nil?; return l.length == r.length && l.each_with_index.all? { |x, i| k_eq(x, r[i], w) } if k == 'List'; return l.length == r.length && l.all? { |key, x| r.key?(key) && k_eq(x, r[key], w) } if k == 'Tuple'; k_num(l) == k_num(r) end; def k_num(v); Numeric === v && !(Integer === v) && !(Float === v) ? v.to_f : v end; def k_pair(l, r); a = k_type_of(l); b = k_type_of(r); a = 'Float' if a == 'Int'; b = 'Float' if b == 'Int'; a == b ? a : nil end; def k_refuse(expected, v); p_raise('schema', nil, "expected #{expected}, got #{k_type_of(v)}") end; def k_type_of(v); return 'Duration' if k_duration(v); return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false); case v; when nil then 'Null'; when Integer then 'Int'; when Float, Numeric then 'Float'; when true, false then 'Bool'; when String then 'String'; when Proc then 'Function'; when Array then 'List'; when Range then 'Interval'; when Hash then 'Tuple'; else 'Unknown' end; end; def k_walk(w); w[0] += 1; raise "Value size limit (1000000) exceeded: one operation reads no more values than that, and a value built from shared parts counts as it is written out; raise the limit maxValueSize of the compiler to allow larger values" if w[0] > 1000000 end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_eq(k_arg(["ab"].first, 'String').upcase, "AB"); true) }.call(nil);
