




->(_) { def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(v_a, v_b) }; v_f.call(-987654321, 2147483647)) == 1159829326; true) }.call(nil);
->(_) { def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(v_a, v_b) }; v_f.call(-9007199254740991, 2147483647)) == 2143289344; true) }.call(nil);
->(_) { def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(v_a, v_b) }; v_f.call(9007199254740991, 46341)) == 7438; true) }.call(nil);


->(_) { def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; def k_mul(l, r); raise "Array multiplication is not supported" if Array === l || Array === r; return k_str_mul(l, r) if String === l && Integer === r; return k_str_mul(r, l) if String === r && Integer === l; l * r end; def k_str_mul(s, n); return '' if n <= 0; raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if s.length * n > 10000000; s * n end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { k_mod(k_mul(v_a, v_b), 2147483647) }; v_f.call(2147483646, 40503)) == 2147443144; true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; (raise "Assertion failed" unless (v_f = ->(v_a) { k_mod(k_add(46339 * 46340, v_a), 2147483647) }; v_f.call(2147483646)) == 2147349259; true) }.call(nil);


->(_) { def k_div(l, r); return l / r if ActiveSupport::Duration === l; return l.fdiv(r) if Integer === l && Integer === r; l / r end; (raise "Assertion failed" unless (v_f = ->(v_a, v_b) { (k_div(v_a, v_b)).floor }; v_f.call(9007199254740991, 2147483647)) == 4194304; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_x) { v_x.floor }; v_f.call(-0.5)) == -1; true) }.call(nil);


->(_) { def k_pow(l, r); raise "Exponentiation result exceeds the size limit (10000000 bits); raise ELO_MAX_STRING_LENGTH to allow larger results" if Integer === l && Integer === r && r > 1 && l.abs > 1 && r * Math.log2(l.abs) > 10000000; v = l ** r; Rational === v ? v.to_f : v end; (raise "Assertion failed" unless (v_f = ->(v_x) { k_pow(v_x, 0.5) }; v_f.call(2)) == 1.4142135623730951; true) }.call(nil);
->(_) { def k_pow(l, r); raise "Exponentiation result exceeds the size limit (10000000 bits); raise ELO_MAX_STRING_LENGTH to allow larger results" if Integer === l && Integer === r && r > 1 && l.abs > 1 && r * Math.log2(l.abs) > 10000000; v = l ** r; Rational === v ? v.to_f : v end; (raise "Assertion failed" unless (v_f = ->(v_x) { k_pow(v_x, 0.5) }; v_f.call(12345.678)) == 111.11110655555547; true) }.call(nil);
