->(_) { (raise "Assertion failed" unless [3, 1, 4, 1, 5].max == 5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless [42].max == 42; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless [k_neg(3), k_neg(1), k_neg(4)].max == k_neg(1); true) }.call(nil);
->(_) { (raise "Assertion failed" unless ([].max).nil?; true) }.call(nil);


->(_) { def k_sub(l, r); if (Date === l || Time === l) && (Date === r || Time === r); return ((l.to_datetime - r.to_datetime) * 86400).to_i.seconds end; l - r; end; (raise "Assertion failed" unless (->(v) { case v when NilClass; 'Null' when ActiveSupport::Duration; 'Duration' when Date, DateTime, Time; 'DateTime' when Integer; 'Int' when Float; 'Float' when TrueClass, FalseClass; 'Bool' when String; 'String' when Proc; 'Function' when Array; 'List' else 'Tuple' end }).call([Date.today.beginning_of_day, k_sub(Date.today.beginning_of_day, ActiveSupport::Duration.parse("P1D"))].max) == "DateTime"; true) }.call(nil);
->(_) { def k_sub(l, r); if (Date === l || Time === l) && (Date === r || Time === r); return ((l.to_datetime - r.to_datetime) * 86400).to_i.seconds end; l - r; end; (raise "Assertion failed" unless [Date.today.beginning_of_day, k_sub(Date.today.beginning_of_day, ActiveSupport::Duration.parse("P1D"))].max == Date.today.beginning_of_day; true) }.call(nil);


->(_) { (raise "Assertion failed" unless [3, 7].max == 7; true) }.call(nil);
->(_) { (raise "Assertion failed" unless [7, 3].max == 7; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless [k_neg(5), 2].max == 2; true) }.call(nil);
->(_) { (raise "Assertion failed" unless [4, 4].max == 4; true) }.call(nil);
->(_) { (raise "Assertion failed" unless [2.5, 1.5].max == 2.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless [1, 2.5].max == 2.5; true) }.call(nil);

->(_) { (raise "Assertion failed" unless [[15, 10].min, 0].max == 10; true) }.call(nil);
->(_) { def k_neg(v); return -v if v.is_a?(Numeric) || v.is_a?(ActiveSupport::Duration); p_raise('schema', nil, "expected Int or Float, got #{v.nil? ? 'Null' : v.class}") end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless [[k_neg(3), 10].min, 0].max == 0; true) }.call(nil);
->(_) { (raise "Assertion failed" unless [[5, 10].min, 0].max == 5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ["a", "b"].max == "b"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ["b", "a"].max == "b"; true) }.call(nil);
