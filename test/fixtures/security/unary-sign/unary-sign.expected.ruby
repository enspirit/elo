




->(_) { (raise "Assertion failed" unless --1 == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless --1 == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_x = 5; --v_x) == 5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_x = 5; --v_x) == 5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_x = 5; ++v_x) == 5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless true || --5 > 0; true) }.call(nil);
