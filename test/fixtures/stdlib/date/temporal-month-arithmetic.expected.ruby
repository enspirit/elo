











->(_) { (raise "Assertion failed" unless Date.parse("2026-03-01") + ActiveSupport::Duration.parse("P1M") == Date.parse("2026-04-01"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless Date.parse("2026-03-01") + ActiveSupport::Duration.parse("P2M") == Date.parse("2026-05-01"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless Date.parse("2026-03-01") + ActiveSupport::Duration.parse("P3M") == Date.parse("2026-06-01"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless Date.parse("2026-04-01") - ActiveSupport::Duration.parse("P1M") == Date.parse("2026-03-01"); true) }.call(nil);


->(_) { (raise "Assertion failed" unless Date.parse("2026-01-31") + ActiveSupport::Duration.parse("P1M") == Date.parse("2026-02-28"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless Date.parse("2026-03-31") - ActiveSupport::Duration.parse("P1M") == Date.parse("2026-02-28"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless Date.parse("2026-05-31") + ActiveSupport::Duration.parse("P1M") == Date.parse("2026-06-30"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless Date.parse("2026-01-31") + ActiveSupport::Duration.parse("P1M") + ActiveSupport::Duration.parse("P1M") == Date.parse("2026-03-28"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless Date.parse("2026-01-31") + ActiveSupport::Duration.parse("P1Y") == Date.parse("2027-01-31"); true) }.call(nil);


->(_) { (raise "Assertion failed" unless Date.parse("2026-03-01") + ActiveSupport::Duration.parse("P1M1D") == Date.parse("2026-04-02"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless Date.parse("2026-01-31") + ActiveSupport::Duration.parse("P1M1D") == Date.parse("2026-03-01"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless Date.parse("2026-03-01") + ActiveSupport::Duration.parse("P1Y1M1D") == Date.parse("2027-04-02"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless Date.parse("2026-03-01") + (ActiveSupport::Duration.parse("P1M") + ActiveSupport::Duration.parse("P1M")) == Date.parse("2026-05-01"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless Date.parse("2026-03-01") + (ActiveSupport::Duration.parse("P1M") + ActiveSupport::Duration.parse("P1D")) == Date.parse("2026-04-02"); true) }.call(nil);


->(_) { def k_add(l, r); return l + r if ['Float', 'String', 'List', 'Duration'].include?(k_pair(l, r)); return l + r if k_type_of(l) == 'DateTime' && k_duration(r); return r + l if k_duration(l) && k_type_of(r) == 'DateTime'; k_no_operator('+', l, r) end; def k_duration(v); defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false end; def k_no_operator(op, l, r); p_raise('schema', nil, "#{k_type_of(l)} #{op} #{k_type_of(r)} is not an Elo operation") end; def k_pair(l, r); a = k_type_of(l); b = k_type_of(r); a = 'Float' if a == 'Int'; b = 'Float' if b == 'Int'; a == b ? a : nil end; def k_type_of(v); return 'Duration' if k_duration(v); return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false); case v; when nil then 'Null'; when Integer then 'Int'; when Float, Numeric then 'Float'; when true, false then 'Bool'; when String then 'String'; when Proc then 'Function'; when Array then 'List'; when Range then 'Interval'; when Hash then 'Tuple'; else 'Unknown' end; end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_add(DateTime.parse("2026-05-15T08:00:00Z"), ActiveSupport::Duration.parse("P1M")) == DateTime.parse("2026-06-15T08:00:00Z"); true) }.call(nil);
->(_) { def k_duration(v); defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false end; def k_no_operator(op, l, r); p_raise('schema', nil, "#{k_type_of(l)} #{op} #{k_type_of(r)} is not an Elo operation") end; def k_pair(l, r); a = k_type_of(l); b = k_type_of(r); a = 'Float' if a == 'Int'; b = 'Float' if b == 'Int'; a == b ? a : nil end; def k_sub(l, r); k = k_pair(l, r); return l - r if k == 'Float' || k == 'Duration'; return ((l.to_datetime - r.to_datetime) * 86400).to_i.seconds if k == 'DateTime'; return l - r if k_type_of(l) == 'DateTime' && k_duration(r); k_no_operator('-', l, r) end; def k_type_of(v); return 'Duration' if k_duration(v); return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false); case v; when nil then 'Null'; when Integer then 'Int'; when Float, Numeric then 'Float'; when true, false then 'Bool'; when String then 'String'; when Proc then 'Function'; when Array then 'List'; when Range then 'Interval'; when Hash then 'Tuple'; else 'Unknown' end; end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_sub(DateTime.parse("2026-06-30T08:00:00Z"), ActiveSupport::Duration.parse("P1M")) == DateTime.parse("2026-05-30T08:00:00Z"); true) }.call(nil);
->(_) { def k_add(l, r); return l + r if ['Float', 'String', 'List', 'Duration'].include?(k_pair(l, r)); return l + r if k_type_of(l) == 'DateTime' && k_duration(r); return r + l if k_duration(l) && k_type_of(r) == 'DateTime'; k_no_operator('+', l, r) end; def k_duration(v); defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false end; def k_no_operator(op, l, r); p_raise('schema', nil, "#{k_type_of(l)} #{op} #{k_type_of(r)} is not an Elo operation") end; def k_pair(l, r); a = k_type_of(l); b = k_type_of(r); a = 'Float' if a == 'Int'; b = 'Float' if b == 'Int'; a == b ? a : nil end; def k_type_of(v); return 'Duration' if k_duration(v); return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false); case v; when nil then 'Null'; when Integer then 'Int'; when Float, Numeric then 'Float'; when true, false then 'Bool'; when String then 'String'; when Proc then 'Function'; when Array then 'List'; when Range then 'Interval'; when Hash then 'Tuple'; else 'Unknown' end; end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless k_add(DateTime.parse("2026-05-31T08:00:00Z"), ActiveSupport::Duration.parse("P1M")) == DateTime.parse("2026-06-30T08:00:00Z"); true) }.call(nil);
