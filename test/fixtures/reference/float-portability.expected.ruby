








->(_) { (raise "Assertion failed" unless 0.1 + 0.2 != 0.3; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 0.1 + 0.2 == 0.30000000000000004; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 0.1 * 3 == 0.30000000000000004; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 1.1 * 1.1 == 1.2100000000000002; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 0.7 + 0.1 == 0.7999999999999999; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 2.5.fdiv(0.1) == 25; true) }.call(nil);

->(_) { (raise "Assertion failed" unless 0.30000000000000004 % 0.1 == 2.7755575615628914e-17; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 1000000.1 % 0.7 == 0.40000000004015823; true) }.call(nil);
->(_) { (raise "Assertion failed" unless -7.5 % 2 == 0.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 7.5 % -2 == -0.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 10.0 % 3 == 1.0; true) }.call(nil);
->(_) { (raise "Assertion failed" unless -1e-20 % 1 == 1.0; true) }.call(nil);
->(_) { (raise "Assertion failed" unless -1e-20 % -1 == -1e-20; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 7 % 2.5 == 2.0; true) }.call(nil);
->(_) { (raise "Assertion failed" unless -7 % 2.5 == 0.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 7 % -2.5 == -0.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless -7 % 3 == 2; true) }.call(nil);
