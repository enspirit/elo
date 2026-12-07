














->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({__proto__: 1, a: 2}) == 2; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:a] : nil }).call({a: 2, __proto__: 1}) == 2; true) }.call(nil);
->(_) { (raise "Assertion failed" unless !({__proto__: 1}).nil? == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (->(o) { o.is_a?(Hash) ? o[:b] : nil }).call((->(o) { o.is_a?(Hash) ? o[:x] : nil }).call({x: {__proto__: 1, b: 3}})) == 3; true) }.call(nil);
