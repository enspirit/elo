








->(_) { (raise "Assertion failed" unless ("ab" + "cd").start_with?("abc") == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ("ab" + "cd").end_with?("bcd") == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ("ab" + "cd").include?("bc") == true; true) }.call(nil);
->(_) { def k_duration(v); defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false end; def k_eq(l, r); k = k_pair(l, r); return false if k.nil?; return l.length == r.length && l.each_with_index.all? { |x, i| k_eq(x, r[i]) } if k == 'List'; return l.length == r.length && l.all? { |key, x| r.key?(key) && k_eq(x, r[key]) } if k == 'Tuple'; k_num(l) == k_num(r) end; def k_num(v); Numeric === v && !(Integer === v) && !(Float === v) ? v.to_f : v end; def k_pair(l, r); a = k_type_of(l); b = k_type_of(r); a = 'Float' if a == 'Int'; b = 'Float' if b == 'Int'; a == b ? a : nil end; def k_type_of(v); return 'Duration' if k_duration(v); return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false); case v; when nil then 'Null'; when Integer then 'Int'; when Float, Numeric then 'Float'; when true, false then 'Bool'; when String then 'String'; when Proc then 'Function'; when Array then 'List'; when Range then 'Interval'; when Hash then 'Tuple'; else 'Unknown' end; end; (raise "Assertion failed" unless k_eq(("ab" + "cd").index("c"), 2); true) }.call(nil);
->(_) { (raise "Assertion failed" unless (("ab" + "cd") + "e") == "abcde"; true) }.call(nil);
->(_) { def k_substring(s, start, length); from = [0, start].max; s[from...[from, start + length].max] || '' end; (raise "Assertion failed" unless k_substring("ab" + "cd", 1, 2) == "bc"; true) }.call(nil);
->(_) { def k_slice(s, from, to); from = [0, s.length + from].max if from < 0; to = [0, s.length + to].max if to < 0; s[from...[from, to].max] || '' end; (raise "Assertion failed" unless k_slice("ab" + "cd", 1, 3) == "bc"; true) }.call(nil);
->(_) { def k_replace(s, a, b); s.sub(a) { b } end; (raise "Assertion failed" unless k_replace("ab" + "cd", "c", "Z") == "abZd"; true) }.call(nil);
->(_) { def k_bounded(n); raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if n > 10000000 end; def k_replace_all(s, a, b); k_bounded(s.length + (a.empty? ? s.length + 1 : s.scan(a).length) * (b.length - a.length)); s.gsub(a) { b } end; (raise "Assertion failed" unless k_replace_all("ab" + "cdc", "c", "Z") == "abZdZ"; true) }.call(nil);
->(_) { def k_pad(s, n, p, at_start); raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if n > 10000000; return s if p.empty?; at_start ? s.rjust(n, p) : s.ljust(n, p) end; (raise "Assertion failed" unless k_pad(("a" + "b"), 4, "0", true) == "00ab"; true) }.call(nil);
->(_) { def k_pad(s, n, p, at_start); raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if n > 10000000; return s if p.empty?; at_start ? s.rjust(n, p) : s.ljust(n, p) end; (raise "Assertion failed" unless k_pad(("a" + "b"), 4, "0", false) == "ab00"; true) }.call(nil);
->(_) { def k_duration(v); defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false end; def k_eq(l, r); k = k_pair(l, r); return false if k.nil?; return l.length == r.length && l.each_with_index.all? { |x, i| k_eq(x, r[i]) } if k == 'List'; return l.length == r.length && l.all? { |key, x| r.key?(key) && k_eq(x, r[key]) } if k == 'Tuple'; k_num(l) == k_num(r) end; def k_num(v); Numeric === v && !(Integer === v) && !(Float === v) ? v.to_f : v end; def k_pair(l, r); a = k_type_of(l); b = k_type_of(r); a = 'Float' if a == 'Int'; b = 'Float' if b == 'Int'; a == b ? a : nil end; def k_split(s, sep); return [] if s.empty?; return s.chars if sep.empty?; s.split(Regexp.new(Regexp.escape(sep)), -1) end; def k_type_of(v); return 'Duration' if k_duration(v); return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false); case v; when nil then 'Null'; when Integer then 'Int'; when Float, Numeric then 'Float'; when true, false then 'Bool'; when String then 'String'; when Proc then 'Function'; when Array then 'List'; when Range then 'Interval'; when Hash then 'Tuple'; else 'Unknown' end; end; (raise "Assertion failed" unless k_eq(k_split("a," + "b", ","), ["a", "b"]); true) }.call(nil);
->(_) { (raise "Assertion failed" unless ("ab" + "cd").reverse == "dcba"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ("a" + "b").empty? == false; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (" " + " ").strip.empty? == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ("ab" + "cd").length == 4; true) }.call(nil);
->(_) { (raise "Assertion failed" unless ("ab" + "cd").upcase == "ABCD"; true) }.call(nil);
