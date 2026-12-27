













->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; (raise "Assertion failed" unless (v_f = ->(v_x) { k_add(v_x, ActiveSupport::Duration.parse("P1D")) }; v_f.call(ActiveSupport::Duration.parse("P1D"))) == ActiveSupport::Duration.parse("P2D"); true) }.call(nil);
->(_) { def k_sub(l, r); if (Date === l || Time === l) && (Date === r || Time === r); return ((l.to_datetime - r.to_datetime) * 86400).to_i.seconds end; l - r; end; (raise "Assertion failed" unless (v_f = ->(v_x) { k_sub(v_x, ActiveSupport::Duration.parse("P1D")) }; v_f.call(ActiveSupport::Duration.parse("P2D"))) == ActiveSupport::Duration.parse("P1D"); true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_add(v_x, v_y) }; v_f.call(ActiveSupport::Duration.parse("P1D"), ActiveSupport::Duration.parse("P1D"))) == ActiveSupport::Duration.parse("P2D"); true) }.call(nil);
->(_) { def k_mul(l, r); raise "Array multiplication is not supported" if Array === l || Array === r; return k_str_mul(l, r) if String === l && Integer === r; return k_str_mul(r, l) if String === r && Integer === l; l * r end; def k_str_mul(s, n); return '' if n <= 0; raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if s.length * n > 10000000; s * n end; (raise "Assertion failed" unless (v_f = ->(v_x) { k_mul(v_x, 2) }; v_f.call(ActiveSupport::Duration.parse("P1D"))) == ActiveSupport::Duration.parse("P2D"); true) }.call(nil);
->(_) { def k_div(l, r); return l / r if ActiveSupport::Duration === l; return l.fdiv(r) if Integer === l && Integer === r; l / r end; (raise "Assertion failed" unless (v_f = ->(v_x) { k_div(v_x, 2) }; v_f.call(ActiveSupport::Duration.parse("P2D"))) == ActiveSupport::Duration.parse("P1D"); true) }.call(nil);


->(_) { (raise "Assertion failed" unless (v_f = ->(v_x) { v_x == ActiveSupport::Duration.parse("P1D") }; v_f.call(ActiveSupport::Duration.parse("P1D"))) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_x) { v_x == ActiveSupport::Duration.parse("P1D") }; v_f.call(ActiveSupport::Duration.parse("P2D"))) == false; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_x) { v_x != ActiveSupport::Duration.parse("P1D") }; v_f.call(ActiveSupport::Duration.parse("P2D"))) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { v_x == v_y }; v_f.call(ActiveSupport::Duration.parse("P1D"), ActiveSupport::Duration.parse("P1D"))) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { v_x == v_y }; v_f.call(ActiveSupport::Duration.parse("PT24H"), ActiveSupport::Duration.parse("P1D"))) == true; true) }.call(nil);


->(_) { (raise "Assertion failed" unless (v_f = ->(v_x) { v_x < ActiveSupport::Duration.parse("P2D") }; v_f.call(ActiveSupport::Duration.parse("P1D"))) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_x) { v_x >= ActiveSupport::Duration.parse("P1D") }; v_f.call(ActiveSupport::Duration.parse("P2D"))) == true; true) }.call(nil);


->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; (raise "Assertion failed" unless (v_f = ->(v_x) { k_add(v_x, ActiveSupport::Duration.parse("P1D")) }; v_f.call(DateTime.parse("2024-01-15T00:00:00Z"))) == DateTime.parse("2024-01-16T00:00:00Z"); true) }.call(nil);
->(_) { def k_sub(l, r); if (Date === l || Time === l) && (Date === r || Time === r); return ((l.to_datetime - r.to_datetime) * 86400).to_i.seconds end; l - r; end; (raise "Assertion failed" unless (v_f = ->(v_x) { k_sub(v_x, ActiveSupport::Duration.parse("P1D")) }; v_f.call(DateTime.parse("2024-01-16T00:00:00Z"))) == DateTime.parse("2024-01-15T00:00:00Z"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_f = ->(v_x) { v_x == DateTime.parse("2024-01-15T00:00:00Z") }; v_f.call(DateTime.parse("2024-01-15T00:00:00Z"))) == true; true) }.call(nil);
->(_) { def k_sub(l, r); if (Date === l || Time === l) && (Date === r || Time === r); return ((l.to_datetime - r.to_datetime) * 86400).to_i.seconds end; l - r; end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_sub(v_x, v_y) }; v_f.call(DateTime.parse("2024-01-16T00:00:00Z"), DateTime.parse("2024-01-15T00:00:00Z"))) == ActiveSupport::Duration.parse("P1D"); true) }.call(nil);


->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_add(v_x, v_y) }; v_f.call(Date.parse("2026-03-01"), ActiveSupport::Duration.parse("P1M"))) == Date.parse("2026-04-01"); true) }.call(nil);
->(_) { def k_sub(l, r); if (Date === l || Time === l) && (Date === r || Time === r); return ((l.to_datetime - r.to_datetime) * 86400).to_i.seconds end; l - r; end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_sub(v_x, v_y) }; v_f.call(Date.parse("2026-04-01"), ActiveSupport::Duration.parse("P1M"))) == Date.parse("2026-03-01"); true) }.call(nil);



->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; def k_mul(l, r); raise "Array multiplication is not supported" if Array === l || Array === r; return k_str_mul(l, r) if String === l && Integer === r; return k_str_mul(r, l) if String === r && Integer === l; l * r end; def k_str_mul(s, n); return '' if n <= 0; raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if s.length * n > 10000000; s * n end; (raise "Assertion failed" unless (v_f = ->(v_x, v_n) { k_mul(v_x, v_n) }; k_add(Date.parse("2026-03-01"), v_f.call(ActiveSupport::Duration.parse("P1M"), 2))) == Date.parse("2026-05-01"); true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; def k_mul(l, r); raise "Array multiplication is not supported" if Array === l || Array === r; return k_str_mul(l, r) if String === l && Integer === r; return k_str_mul(r, l) if String === r && Integer === l; l * r end; def k_str_mul(s, n); return '' if n <= 0; raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if s.length * n > 10000000; s * n end; (raise "Assertion failed" unless (v_f = ->(v_x, v_n) { k_mul(v_n, v_x) }; k_add(Date.parse("2026-03-01"), v_f.call(ActiveSupport::Duration.parse("P1M"), -1))) == Date.parse("2026-02-01"); true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; def k_sub(l, r); if (Date === l || Time === l) && (Date === r || Time === r); return ((l.to_datetime - r.to_datetime) * 86400).to_i.seconds end; l - r; end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_sub(v_x, v_y) }; k_add(Date.parse("2026-01-31"), v_f.call(ActiveSupport::Duration.parse("P1M"), ActiveSupport::Duration.parse("P10D")))) == Date.parse("2026-02-18"); true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; def k_sub(l, r); if (Date === l || Time === l) && (Date === r || Time === r); return ((l.to_datetime - r.to_datetime) * 86400).to_i.seconds end; l - r; end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_sub(v_x, v_y) }; k_add(Date.parse("2026-03-01"), v_f.call(ActiveSupport::Duration.parse("P2M"), ActiveSupport::Duration.parse("P1M")))) == Date.parse("2026-04-01"); true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; (raise "Assertion failed" unless (v_f = ->(v_x, v_y) { k_add(v_x, v_y) }; k_add(Date.parse("2026-03-01"), v_f.call(ActiveSupport::Duration.parse("P1M"), ActiveSupport::Duration.parse("P1D")))) == Date.parse("2026-04-02"); true) }.call(nil);


->(_) { (raise "Assertion failed" unless ActiveSupport::Duration.parse("P1D") + ActiveSupport::Duration.parse("P1D") == ActiveSupport::Duration.parse("P2D"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless ActiveSupport::Duration.parse("P1D") == ActiveSupport::Duration.parse("P1D"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless ActiveSupport::Duration.parse("PT24H") == ActiveSupport::Duration.parse("P1D"); true) }.call(nil);
->(_) { def k_add(l, r); return r + l if ActiveSupport::Duration === l && (Date === r || Time === r); l + r end; (raise "Assertion failed" unless k_add(DateTime.parse("2024-01-15T00:00:00Z"), ActiveSupport::Duration.parse("P1D")) == DateTime.parse("2024-01-16T00:00:00Z"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless Date.parse("2026-03-01") + ActiveSupport::Duration.parse("P1M") == Date.parse("2026-04-01"); true) }.call(nil);
->(_) { def k_mul(l, r); raise "Array multiplication is not supported" if Array === l || Array === r; return k_str_mul(l, r) if String === l && Integer === r; return k_str_mul(r, l) if String === r && Integer === l; l * r end; def k_str_mul(s, n); return '' if n <= 0; raise "String length limit (10000000) exceeded; raise ELO_MAX_STRING_LENGTH to allow larger strings" if s.length * n > 10000000; s * n end; (raise "Assertion failed" unless Date.parse("2026-03-01") + k_mul(ActiveSupport::Duration.parse("P1M"), 2) == Date.parse("2026-05-01"); true) }.call(nil);
->(_) { def k_sub(l, r); if (Date === l || Time === l) && (Date === r || Time === r); return ((l.to_datetime - r.to_datetime) * 86400).to_i.seconds end; l - r; end; (raise "Assertion failed" unless Date.parse("2026-01-31") + k_sub(ActiveSupport::Duration.parse("P1M"), ActiveSupport::Duration.parse("P10D")) == Date.parse("2026-02-18"); true) }.call(nil);
