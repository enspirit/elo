





->(_) { def k_apply(f, *args); p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f; f.call(*args) end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (begin; (->() { (v_f = ->(v_x) { (->(o) { o.is_a?(Hash) ? o[:score] : nil }).call(v_x) >= 0 }; k_apply(v_f, {})) }).call; raise "Expected error but none thrown"; rescue => e; raise e if e.message == "Expected error but none thrown"; true; end); true) }.call(nil);
->(_) { def k_apply(f, *args); p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f; f.call(*args) end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_f = ->(v_x) { (->(o) { o.is_a?(Hash) ? o[:score] : nil }).call(v_x) >= 0 }; k_apply(v_f, {score: 1})) == true; true) }.call(nil);
->(_) { def k_apply(f, *args); p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f; f.call(*args) end; def p_err(m, k, pa, l); e = StandardError.new(m); e.define_singleton_method(:kind) { k }; e.define_singleton_method(:path) { pa }; e.define_singleton_method(:label) { l }; e end; def p_raise(k, l, m); raise p_err(m, k, nil, l) end; (raise "Assertion failed" unless (v_f = ->(v_x) { (->(o) { o.is_a?(Hash) ? o[:score] : nil }).call(v_x) >= 0 }; k_apply(v_f, {score: -1})) == false; true) }.call(nil);
