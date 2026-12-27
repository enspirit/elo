





->(_) { def k_proc(f); raise "Expected a function, got #{f.class}" unless Proc === f; f end; (raise "Assertion failed" unless (begin; (->() { ->(v_p) { ["6 * 7"].reduce(1, &k_proc((->(a, i) { a.is_a?(Array) && i.is_a?(Integer) && i >= 0 && i < a.length ? a[i] : nil }).call(v_p, 0))) }.call([:instance_eval]) }).call; raise "Expected error but none thrown"; rescue => e; raise e if e.message == "Expected error but none thrown"; true; end); true) }.call(nil);
->(_) { def k_fetch(d, p); return nil unless p.is_a?(Array); p.reduce(d) { |cur, seg| break nil if cur.nil?; seg.is_a?(Integer) ? (cur.is_a?(Array) ? cur[seg] : nil) : (cur.is_a?(Hash) ? cur[seg.is_a?(String) ? seg.to_sym : seg] : nil) } end; def k_proc(f); raise "Expected a function, got #{f.class}" unless Proc === f; f end; (raise "Assertion failed" unless (begin; (->() { ["1 + 1"].reduce("", &k_proc(k_fetch([:instance_eval], [0]))) }).call; raise "Expected error but none thrown"; rescue => e; raise e if e.message == "Expected error but none thrown"; true; end); true) }.call(nil);
->(_) { def k_proc(f); raise "Expected a function, got #{f.class}" unless Proc === f; f end; (raise "Assertion failed" unless (begin; (->() { ->(v_p) { ["1 + 1"].map(&k_proc((->(a, i) { a.is_a?(Array) && i.is_a?(Integer) && i >= 0 && i < a.length ? a[i] : nil }).call(v_p, 0))) }.call([:instance_eval]) }).call; raise "Expected error but none thrown"; rescue => e; raise e if e.message == "Expected error but none thrown"; true; end); true) }.call(nil);
