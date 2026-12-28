












->(_) { (raise "Assertion failed" unless -987654321 % 2147483647 == 1159829326; true) }.call(nil);
->(_) { (raise "Assertion failed" unless -9007199254740991 % 2147483647 == 2143289344; true) }.call(nil);
->(_) { (raise "Assertion failed" unless 9007199254740991 % 46341 == 7438; true) }.call(nil);


->(_) { (raise "Assertion failed" unless 2147483646 * 40503 % 2147483647 == 2147443144; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (46339 * 46340 + 2147483646) % 2147483647 == 2147349259; true) }.call(nil);


->(_) { (raise "Assertion failed" unless (9007199254740991.fdiv(2147483647)).floor == 4194304; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (-0.5).floor == -1; true) }.call(nil);


->(_) { def k_pow(l, r); raise "Exponentiation result exceeds the size limit (10000000 bits); raise ELO_MAX_STRING_LENGTH to allow larger results" if Integer === l && Integer === r && r > 1 && l.abs > 1 && r * Math.log2(l.abs) > 10000000; v = l ** r; Rational === v ? v.to_f : v end; (raise "Assertion failed" unless k_pow(2, 0.5) == 1.4142135623730951; true) }.call(nil);
->(_) { def k_pow(l, r); raise "Exponentiation result exceeds the size limit (10000000 bits); raise ELO_MAX_STRING_LENGTH to allow larger results" if Integer === l && Integer === r && r > 1 && l.abs > 1 && r * Math.log2(l.abs) > 10000000; v = l ** r; Rational === v ? v.to_f : v end; (raise "Assertion failed" unless k_pow(12345.678, 0.5) == 111.11110655555547; true) }.call(nil);
