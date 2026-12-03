












->(_) { (raise "Assertion failed" unless {a: 1}[:a] == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: 1}[:a] != 2; true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: 1.5}[:a] == 1.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: 1.0}[:a] == 1; true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: true}[:a] == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: false}[:a] != true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: "x"}[:a] == "x"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: Date.parse("2024-01-15")}[:a] == Date.parse("2024-01-15"); true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: DateTime.parse("2024-01-15T10:30:00Z")}[:a] == DateTime.parse("2024-01-15T10:30:00Z"); true) }.call(nil);


->(_) { (raise "Assertion failed" unless {a: 1}[:a] + 1 == 2; true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: 7}[:a] - 2 == 5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: 3}[:a] * 3 == 9; true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: 10}[:a].fdiv(4) == 2.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: 1, b: 2}[:a] + {a: 1, b: 2}[:b] == 3; true) }.call(nil);


->(_) { (raise "Assertion failed" unless {a: "x", b: "y"}[:a] + {a: "x", b: "y"}[:b] == "xy"; true) }.call(nil);


->(_) { (raise "Assertion failed" unless {a: 10}[:a] > 9; true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: 10}[:a] >= 10; true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: 10}[:a] < 11; true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: 1, b: 2}[:a] < {a: 1, b: 2}[:b]; true) }.call(nil);

->(_) { (raise "Assertion failed" unless {a: "a", b: "b"}[:a] < {a: "a", b: "b"}[:b]; true) }.call(nil);




->(_) { (raise "Assertion failed" unless {a: "x"}[:a].upcase == "X"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless {a: " x "}[:a].strip == "x"; true) }.call(nil);


->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; v_o[:n]) == 10; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; v_o[:n] + 5) == 15; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {x: "12"}; (->(s) { Integer(s, 10) rescue raise ".: expected Int, got #{s.inspect}" }).call(->() { v = v_o[:x]; return v unless v.nil?; 0 }.call)) == 12; true) }.call(nil);






->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; v_n = v_o[:n]; v_n) == 10; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; v_n = v_o[:n]; v_n + 5) == 15; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; v_n = v_o[:n]; v_m = v_n; v_m * 2) == 20; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {n: 10}; v_n = v_o[:n]; v_m = v_n; v_m > 9) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {f: 1.5}; v_f = v_o[:f]; v_f) == 1.5; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {b: true}; v_b = v_o[:b]; v_b) == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {d: Date.parse("2024-01-15")}; v_d = v_o[:d]; v_d) == Date.parse("2024-01-15"); true) }.call(nil);

->(_) { (raise "Assertion failed" unless (v_o = {s: "x"}; v_s = v_o[:s]; v_s + "-a") == "x-a"; true) }.call(nil);
->(_) { (raise "Assertion failed" unless (v_o = {s: "a", t: "b"}; v_s = v_o[:s]; v_t = v_o[:t]; v_s < v_t) == true; true) }.call(nil);
