



->(_) { (raise "Assertion failed" unless (v_s = "ab"; v_r = (v_s + "X"); v_s) == "ab"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_s = "ab"; (v_s + "X")) == "abX"; true) }.call(nil);
