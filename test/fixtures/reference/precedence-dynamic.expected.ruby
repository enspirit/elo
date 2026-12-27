






->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; def k_mul(l, r); raise "Array multiplication is not supported" if Array === l || Array === r; return k_str_mul(l, r) if String === l && Integer === r; return k_str_mul(r, l) if String === r && Integer === l; l * r end; def k_str_mul(s, n); return '' if n <= 0; raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if s.length * n > 10000000; s * n end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_mul(12, k_add(v_x, v_y)) }; v_f.call(1, 2)) == 36; true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; def k_mul(l, r); raise "Array multiplication is not supported" if Array === l || Array === r; return k_str_mul(l, r) if String === l && Integer === r; return k_str_mul(r, l) if String === r && Integer === l; l * r end; def k_str_mul(s, n); return '' if n <= 0; raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if s.length * n > 10000000; s * n end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_mul(k_add(v_x, v_y), 12) }; v_f.call(1, 2)) == 36; true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; def k_sub(l, r); if (Date === l || Time === l) && (Date === r || Time === r); return ((l.to_datetime - r.to_datetime) * 86400).to_i.seconds end; l - r; end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_sub(12, k_add(v_x, v_y)) }; v_f.call(1, 2)) == 9; true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; def k_div(l, r); return l / r if ActiveSupport::Duration === l; return l.fdiv(r) if Integer === l && Integer === r; l / r end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_div(12, k_add(v_x, v_y)) }; v_f.call(1, 2)) == 4; true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; def k_mod(l, r); raise "Modulo requires numeric operands" unless Numeric === l && Numeric === r; l % r end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_mod(12, k_add(v_x, v_y)) }; v_f.call(5, 2)) == 5; true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; def k_pow(l, r); raise "Exponentiation result exceeds the size limit (10000000 bits); raise ELO_MAX_STRING_LENGTH to allow larger results" if Integer === l && Integer === r && r > 1 && l.abs > 1 && r * Math.log2(l.abs) > 10000000; v = l ** r; Rational === v ? v.to_f : v end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_pow(k_add(v_x, v_y), 2) }; v_f.call(1, 2)) == 9; true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { -(k_add(v_x, v_y)) }; v_f.call(40, 15)) == -55; true) }.call(nil);
->(_) { def k_mul(l, r); raise "Array multiplication is not supported" if Array === l || Array === r; return k_str_mul(l, r) if String === l && Integer === r; return k_str_mul(r, l) if String === r && Integer === l; l * r end; def k_str_mul(s, n); return '' if n <= 0; raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if s.length * n > 10000000; s * n end; def k_sub(l, r); if (Date === l || Time === l) && (Date === r || Time === r); return ((l.to_datetime - r.to_datetime) * 86400).to_i.seconds end; l - r; end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_mul(2, k_sub(v_x, v_y)) }; v_f.call(5, 1)) == 8; true) }.call(nil);
->(_) { def k_div(l, r); return l / r if ActiveSupport::Duration === l; return l.fdiv(r) if Integer === l && Integer === r; l / r end; def k_mul(l, r); raise "Array multiplication is not supported" if Array === l || Array === r; return k_str_mul(l, r) if String === l && Integer === r; return k_str_mul(r, l) if String === r && Integer === l; l * r end; def k_str_mul(s, n); return '' if n <= 0; raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if s.length * n > 10000000; s * n end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_div(100, k_mul(v_x, v_y)) }; v_f.call(2, 5)) == 10; true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; def k_mul(l, r); raise "Array multiplication is not supported" if Array === l || Array === r; return k_str_mul(l, r) if String === l && Integer === r; return k_str_mul(r, l) if String === r && Integer === l; l * r end; def k_str_mul(s, n); return '' if n <= 0; raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if s.length * n > 10000000; s * n end; def k_sub(l, r); if (Date === l || Time === l) && (Date === r || Time === r); return ((l.to_datetime - r.to_datetime) * 86400).to_i.seconds end; l - r; end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y, v_z) { k_sub(k_mul(v_x, k_add(v_y, v_z)), 1) }; v_f.call(2, 3, 4)) == 13; true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; def k_mul(l, r); raise "Array multiplication is not supported" if Array === l || Array === r; return k_str_mul(l, r) if String === l && Integer === r; return k_str_mul(r, l) if String === r && Integer === l; l * r end; def k_str_mul(s, n); return '' if n <= 0; raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if s.length * n > 10000000; s * n end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_mul(k_add(v_x, 1), k_add(v_y, 1)) }; v_f.call(2, 3)) == 12; true) }.call(nil);
->(_) { def k_sub(l, r); if (Date === l || Time === l) && (Date === r || Time === r); return ((l.to_datetime - r.to_datetime) * 86400).to_i.seconds end; l - r; end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_sub(1, k_sub(v_x, v_y)) }; v_f.call(5, 2)) == -2; true) }.call(nil);
->(_) { def k_div(l, r); return l / r if ActiveSupport::Duration === l; return l.fdiv(r) if Integer === l && Integer === r; l / r end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_div(24, k_div(v_x, v_y)) }; v_f.call(6, 2)) == 8; true) }.call(nil);


->(_) { (raise "Assertion failed" unless 12 * (1 + 2) == 36; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 12 - (1 + 2) == 9; true) }.call(nil);
->(_) { (raise "Assertion failed" unless -(40 + 15) == -55; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 24.fdiv(6.fdiv(2)) == 8; true) }.call(nil);


->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_add(v_x, v_y) > 10 }; v_f.call(6, 5)) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { v_x > v_y == true }; v_f.call(2, 1)) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { !(v_x > v_y) }; v_f.call(1, 2)) == true; true) }.call(nil);


->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; (raise "Assertion failed" unless (v_f = ->(v_x) { k_add(v_x, ((true) ? (10) : (20))) }; v_f.call(1)) == 11; true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; (raise "Assertion failed" unless (v_f = ->(v_x) { k_add(v_x, ((false) ? (10) : (20))) }; v_f.call(1)) == 21; true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; (raise "Assertion failed" unless (v_f = ->(v_x) { k_add(((false) ? (10) : (20)), v_x) }; v_f.call(1)) == 21; true) }.call(nil);
->(_) { def k_mul(l, r); raise "Array multiplication is not supported" if Array === l || Array === r; return k_str_mul(l, r) if String === l && Integer === r; return k_str_mul(r, l) if String === r && Integer === l; l * r end; def k_str_mul(s, n); return '' if n <= 0; raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if s.length * n > 10000000; s * n end; (raise "Assertion failed" unless (v_f = ->(v_x) { k_mul(v_x, ((false) ? (3) : (4))) }; v_f.call(2)) == 8; true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; (raise "Assertion failed" unless (v_f = ->(v_x) { -((false) ? (v_x) : (k_add(v_x, 1))) }; v_f.call(3)) == -4; true) }.call(nil);





->(_) { (raise "Assertion failed" unless (v_a = "ab"; ["abc"].map(&->(v_x) { (v_a + "cd").start_with?(v_x) })) == [true]; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_a = "ab"; ["bcd"].map(&->(v_x) { (v_a + "cd").end_with?(v_x) })) == [true]; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_a = "ab"; ["bc"].map(&->(v_x) { (v_a + "cd").include?(v_x) })) == [true]; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_a = "ab"; ["z"].map(&->(v_x) { (v_a + "cd").include?(v_x) })) == [false]; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_a = "ab"; ["c"].map(&->(v_x) { (v_a + "cd").index(v_x) })) == [2]; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_a = "ab"; ["e"].map(&->(v_x) { (v_a + "cd").concat(v_x) })) == ["abcde"]; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_a = "ab"; [1].map(&->(v_x) { (v_a + "cd")[v_x, 2] })) == ["bc"]; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_a = "ab"; [1].map(&->(v_x) { (v_a + "cd")[v_x...3] })) == ["bc"]; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_a = "ab"; ["c"].map(&->(v_x) { (v_a + "cd").sub(v_x) { "Z" } })) == ["abZd"]; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_a = "ab"; ["c"].map(&->(v_x) { (v_a + "cdc").gsub(v_x) { "Z" } })) == ["abZdZ"]; true) }.call(nil);
->(_) { def k_pad(s, n, p, at_start); raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if n > 10000000; at_start ? s.rjust(n, p) : s.ljust(n, p) end; (raise "Assertion failed" unless (v_a = "ab"; ["0"].map(&->(v_x) { k_pad((v_a + "cd"), 6, v_x, true) })) == ["00abcd"]; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_a = "ab"; [","].map(&->(v_x) { (v_a + ",cd").split(v_x) })) == [["ab", "cd"]]; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_a = [1]; [2].map(&->(v_x) { (v_a + [3]).include?(v_x) })) == [false]; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_a = [1]; [3].map(&->(v_x) { (v_a + [3]).include?(v_x) })) == [true]; true) }.call(nil);
