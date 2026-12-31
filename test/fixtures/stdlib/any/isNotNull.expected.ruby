->(_) { (raise "Assertion failed" unless !(nil).nil? == false; true) }.call(nil);
->(_) { (raise "Assertion failed" unless !(42).nil? == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless !("hello").nil? == true; true) }.call(nil);
->(_) { (raise "Assertion failed" unless !(true).nil? == true; true) }.call(nil);
Object.new.instance_eval { def k_index_of(s, x); k_search(s, x); s.index(x) end; def k_search(s, x); raise "Text search limit (100000000) exceeded: the text and what is looked for are too long together; raise the limit maxSearchCost of the compiler to allow longer ones" if (s.length - x.length) * x.length > 100000000 end; ->(_) { (raise "Assertion failed" unless !(k_index_of("hello", "l")).nil? == true; true) } }.call(nil);
Object.new.instance_eval { def k_index_of(s, x); k_search(s, x); s.index(x) end; def k_search(s, x); raise "Text search limit (100000000) exceeded: the text and what is looked for are too long together; raise the limit maxSearchCost of the compiler to allow longer ones" if (s.length - x.length) * x.length > 100000000 end; ->(_) { (raise "Assertion failed" unless !(k_index_of("hello", "x")).nil? == false; true) } }.call(nil);
