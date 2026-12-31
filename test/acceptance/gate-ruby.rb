# The grammar of the Ruby Elo is allowed to emit.
#
# The sibling of test/support/emitted-js-grammar.ts, and the same argument:
# the emitted output is not Ruby, it is a very small sub-grammar of Ruby, and
# writing it down turns "did the emitter remember to escape" into something a
# machine asks on every emission rather than something a reviewer asks once.
#
# Ruby is the target where this matters most, because a double-quoted Ruby
# string is executable:
#
#     Date.parse("2024-01-01#{`id`}")     # runs a shell command
#     /#@ivar/                            # reads a host instance variable
#
# Both were real (fixed in ee67619): the three temporal emitters used
# JSON.stringify, which escapes \ and " but not #, and escapeRegex escaped the
# brace but not the @. Neither is visible as "invalid Ruby" — both parse
# perfectly. They are visible as *node kinds that the emitted language has no
# business containing*, which is what this checks.
#
# Rules:
#
#   1. it parses;
#   2. no `xstring_literal` — a backtick command, anywhere, ever;
#   3. no instance, class or global variable reference — `#@x`, `#@@x`, `#$x`
#      interpolate without needing a brace, so they are the half of the
#      interpolation class that escaping `{` does not cover;
#   4. every `string_embexpr` (a `#{...}`) must be compiler-authored prose.
#      Interpolation is legitimate in Elo's emitted error messages — 210 sites
#      in the corpus, all of the form `#{v.inspect}` or `#{v.class}` — so it
#      cannot simply be banned. It is pinned by shape instead: the interpolated
#      code must be a local variable, optionally with `.inspect`/`.class`, and
#      nothing else. `#{`id`}` fails on the backtick inside it as well.
#
# Reads emitted Ruby on stdin or from the paths given, one program per line,
# and exits non-zero listing every violation.

require 'ripper'

# What a legitimate interpolation is made of.
#
# Interpolation cannot simply be banned outside the helper defs: the emitter
# builds its own error prose inline too, in the schema parsers it emits as
# lambdas — `rescue raise ".: expected Int, got #{v.inspect}"`. Measured over
# the corpus, 73 such sites, and all of them are the same tiny shape: a local
# variable, optionally `.inspect` or `.class`.
#
# So the shape is the rule. A value that escaped its literal brings something
# else with it — `#{`id`}` an xstring_literal, `#{system(...)}` a
# method_add_arg, `#{File.read(...)}` a const — and anything but these five
# node kinds and two method names fails.
#
# `:vcall` — a bare name Ripper could not see bound — is deliberately *not*
# on the list, even though a legitimate `#{v}` would parse that way if `v`
# were not visibly a parameter. It is 0 occurrences over the corpus, and
# allowing it would admit `#{exit}` and `#{caller}`, which are bare names too.
# If this ever fires on something legitimate, the right fix is to look at the
# emission, not to add `:vcall`.
ALLOWED_INTERPOLATION_NODES = [
  :string_embexpr, :var_ref, :call, :@period, :@ident
].freeze
ALLOWED_INTERPOLATION_METHODS = %w[inspect class].freeze

# Every method the emitted code may call on a receiver, outside the helpers.
#
# 72, measured over the corpus. The security value is the absence: `send`,
# `__send__`, `public_send`, `instance_eval`, `instance_exec`, `eval`,
# `method`, `const_get`, `instance_variable_get`, `define_singleton_method`,
# `binding`, `tap` and `then` are all excluded by not being on the list. A
# list someone edits on purpose — adding a name is a decision about what the
# emitted language may reach.
ALLOWED_METHODS = %w[
  abs all? any? build call ceil chr class concat downcase empty? end_with?
  fdiv find first flatten floor gsub inspect is_a? iso8601 join last
  length lstrip map match max merge message min new nil? parse reduce reverse
  round rstrip select sort sort_by split start_with? strip sub sum to_f to_i
  to_s to_sym transform_values uniq upcase
  beginning_of_day beginning_of_month beginning_of_quarter beginning_of_week
  beginning_of_year end_of_day end_of_month end_of_quarter end_of_week
  end_of_year day days hour minute month seconds to_datetime year
].freeze

# Every bare call — a name with no receiver — the emitted code may make.
#
# Measured: the prelude helpers, plus `Integer()`, `lambda` and `method`.
# What is absent is the whole Kernel surface: `system`, `exec`, `spawn`,
# `require`, `load`, `eval`, `fork`, `open`, `gets`, `at_exit`, `send`.
ALLOWED_CALLS = %w[
  # k_apply: the call guard in front of every application; it raises a typed
  # failure for a non-Proc and otherwise calls the value it was given.
  # k_proc: the Proc guard in front of every list function's block. It only refuses
  # a non-function; it calls nothing the expression can name.
  # k_run: k_proc for a function that comes by a name: it calls the function it
  # was given through k_apply, which counts how deep the functions run.
  Integer lambda method k_run
  k_sqrt
  # k_field: a field of a record, by a symbol written in the emission.
  k_field
  k_add k_cat k_flat k_deep_merge k_div k_fetch k_fetch_any k_fetch_object k_float k_dig
  # k_span and k_interval: an interval from two bounds, refused when they are
  # not in order. k_number: a number as text. They only read their operands.
  k_span k_interval k_number
  # k_union: the hull of two intervals, each operand written once; it only reads
  # .first and .last of its arguments.
  k_union
  # k_neg, k_pos: the sign of an untyped operand. They refuse a non-number and
  # otherwise apply the sign to a number; they call nothing the expression names.
  k_neg k_pos
  k_apply k_intersection k_mod k_mul k_pad k_patch k_pow k_proc k_round_to k_str_mul
  k_string k_sub k_to_string
  k_u32 k_xor32 k_and32 k_or32 k_shl32 k_shr32 k_mul32
  p_array p_raise p_read p_schema p_subtype p_union
  # The operations on a value whose kind nothing proved. Each names the kinds
  # it accepts and raises a typed failure for any other, so that no operand
  # reaches an overload of a Ruby operator that Elo never asked for. They take
  # values and call no method the expression can name.
  # k_arg: the check in front of one operand; it returns the value or refuses.
  # k_held_datetime: the same for an operand held for a Datetime, which a Ruby
  # Date is not.
  # k_type_of: the name of a value's kind, a constant string.
  k_arg k_held_datetime k_type_of
  k_eq k_lt k_gt k_lte k_gte
  k_min k_max k_min2 k_max2 k_sum k_avg k_sort k_sort_by k_unique k_contains k_result k_answers k_times k_plus k_minus
  k_extract k_finite k_index_of k_truthy k_join k_replace k_replace_all k_slice k_split k_substring
  # The selectors: a value of the kind, or a string in the one grammar Elo reads.
  # k_now, k_today: the clock, in the timezone of the program. They replace the
  # bare `DateTime.now` and `Date.today`, which read the one of the machine.
  # p_date_in, p_datetime_in: the parsers of a declared date, for that timezone.
  # k_at: the midnight a Date starts with, as a DateTime.
  k_at k_now k_today p_date_in p_datetime_in
  k_int k_date k_datetime k_to_float k_to_bool k_to_duration
  # k_chr: a code point checked to be one. k_data: JSON read, or a typed failure.
  k_chr k_data
].freeze

# Walk a Ripper s-expression, yielding every node that has a symbol head.
def each_node(sexp, &block)
  return unless sexp.is_a?(Array)
  block.call(sexp) if sexp[0].is_a?(Symbol)
  sexp.each { |child| each_node(child, &block) }
end

# The prelude helpers, which are exempt — the Ruby counterpart of the
# FunctionDeclaration exemption in the JavaScript gate, and for the same
# reason. `k_mul`, `p_err`, `p_array` and the rest are emitted as `def`s; they
# are the trusted base, they are where the guarded operations are supposed to
# live, and their error messages are the compiler's own prose. Everything
# outside a `def` is emitter output built around a value, which is what the
# rules below are about.
HELPER_NODES = [:def, :defs].freeze

# Walk only the part of the program that is not inside a helper definition.
def each_node_outside_helpers(sexp, &block)
  return unless sexp.is_a?(Array)
  return if sexp[0].is_a?(Symbol) && HELPER_NODES.include?(sexp[0])
  block.call(sexp) if sexp[0].is_a?(Symbol)
  sexp.each { |child| each_node_outside_helpers(child, &block) }
end

# A block-pass is guarded when it is a lambda literal, or k_proc(...) around one.
def guarded_block?(block)
  case block[0]
  when :lambda
    true
  when :method_add_arg
    fn = block[1]
    fn.is_a?(Array) && fn[0] == :fcall && fn[1].is_a?(Array) && fn[1][1] == 'k_proc'
  else
    false
  end
end

# The program itself, out of the object its helpers are defined on:
# `Object.new.instance_eval { def …; ->(_) { … } }`, called or not. That shape
# and no other, with nothing but `def`s before the lambda, so an `instance_eval`
# anywhere else is one the emission has no business writing.
PROGRAM_OBJECT = [:call, [:call, [:var_ref, 'Object'], '.', 'new'], '.', 'instance_eval'].freeze

def shape(sexp)
  return sexp unless sexp.is_a?(Array)
  return sexp[1] if sexp[0].is_a?(Symbol) && sexp[0].start_with?('@')

  sexp.map { |child| shape(child) }
end

def without_helpers(sexp)
  return sexp unless sexp.is_a?(Array)

  if sexp[0] == :method_add_block && shape(sexp[1]) == PROGRAM_OBJECT && sexp[2][0] == :brace_block
    *helpers, program = sexp[2][2]
    return program if sexp[2][1].nil? && program[0] == :lambda && helpers.all? { |node| node[0] == :def }
  end
  # Only where a program stands: the statement itself, or what `.call` is on.
  case sexp[0]
  when :program then [:program, sexp[1].map { |statement| without_helpers(statement) }]
  when :method_add_arg, :call then [sexp[0], without_helpers(sexp[1]), *sexp[2..]]
  else sexp
  end
end

def violations_in(code)
  found = []

  sexp = Ripper.sexp(code)
  if sexp.nil?
    return [['parses', 'the emission is not valid Ruby']]
  end

  # A backtick command literal is never legitimate, not even in a helper:
  # nothing Elo emits shells out, on any path.
  each_node(sexp) do |node|
    if node[0] == :xstring_literal
      found << ['no-backticks', 'a backtick command literal runs a shell command']
    end
  end

  # A constant assignment is never scoped in Ruby: it rebinds the name for the
  # whole process. Elo type names are uppercase, so the typedef emitter used to
  # write `Integer = ->(v) { … }` and replaced the host's Integer class —
  # reachable from plain source. Emitted code is a pure function of its input,
  # so it assigns no constant, anywhere.
  each_node(sexp) do |node|
    next unless node[0] == :assign
    target = node[1]
    if target.is_a?(Array) && target.inspect.include?(':@const')
      found << ['no-constant-assignment',
                'assigning a constant rebinds it for the whole host process; ' \
                'an Elo binding must be a local']
    end
  end

  # A block passed with `&` is a call of the value's to_proc: a Symbol becomes
  # a method call, a Hash or an object its own method. Only a lambda literal,
  # or k_proc(...) wrapping one, may stand there. Each list function's block is
  # refused otherwise, anywhere it is written.
  each_node(sexp) do |node|
    next unless node[0] == :args_add_block
    block = node[2]
    next unless block.is_a?(Array) && block[0].is_a?(Symbol)
    unless guarded_block?(block)
      found << ['unguarded-block-pass',
                '`&` passes a value that is not a lambda or k_proc(...); ' \
                'a Symbol there is a method call']
    end
  end

  each_node_outside_helpers(without_helpers(sexp)) do |node|
    case node[0]
    when :call
      name = node[3]
      if name.is_a?(Array) && name[1].is_a?(String) && !ALLOWED_METHODS.include?(name[1])
        found << ['no-unlisted-method',
                  "##{name[1]} is not in ALLOWED_METHODS; send, instance_eval, " \
                  'method and const_get are excluded by not being on it']
      end
    when :fcall, :vcall
      name = node[1]
      if name.is_a?(Array) && name[1].is_a?(String) && !ALLOWED_CALLS.include?(name[1])
        found << ['no-unlisted-call',
                  "#{name[1]} is not in ALLOWED_CALLS; the Kernel surface " \
                  '(system, exec, require, eval, open) is excluded by not being on it']
      end
    end

    case node[0]
    when :var_ref, :vcall
      name = node[1]
      if name.is_a?(Array) && [:@ivar, :@cvar, :@gvar].include?(name[0])
        found << ['no-host-variable',
                  "#{name[1]} reads host state, and interpolates with no brace to escape"]
      end
    when :string_embexpr
      kinds = []
      methods = []
      each_node(node) do |inner|
        kinds << inner[0]
        # `[:call, receiver, :".", [:@ident, "inspect", …]]`
        methods << inner[3][1] if inner[0] == :call && inner[3].is_a?(Array) && inner[3][1].is_a?(String)
      end
      unexpected = kinds.uniq - ALLOWED_INTERPOLATION_NODES
      foreign = methods.uniq - ALLOWED_INTERPOLATION_METHODS
      unless unexpected.empty? && foreign.empty?
        found << ['no-unlisted-interpolation',
                  'a #{...} that is not compiler-authored prose over a local: ' \
                  "#{(unexpected + foreign.map(&:to_sym)).inspect}. Every string the " \
                  'emitter builds around a value goes through escapeRubyDQ, which escapes ' \
                  '# so that no interpolation can survive.']
      end
    end
  end

  found.uniq
end

# A harness nobody has seen fail is a harness nobody knows works, and this one
# is all negative space. Each case is a real emission from a real fixed
# vulnerability, or a real emission that must stay allowed.
SELF_TEST = [
  [:reject, 'Date.parse("2024-01-01#{`id`}")',
   'the Ruby temporal-literal RCE: JSON.stringify did not escape #'],
  [:reject, '_m = s.match(/#@x (.*)$/)',
   'the extract() regex RCE: #@ivar needs no brace, so escaping { was not enough'],
  [:reject, 'raise "#{$PROGRAM_NAME}"', 'a global variable reference'],
  [:reject, 'x = "#{system(\'id\')}"', 'an interpolated method call'],
  [:reject, 'x = "#{File.read(\'/etc/passwd\')}"', 'an interpolated constant'],
  [:reject, 'x = "unterminated', 'an emission that is not valid Ruby'],
  [:reject, 'Integer = ->(v) { v }; Integer.call(1)',
   'the type-name scope leak: a constant assignment is process-wide'],
  [:reject, 'x.send(:exit)', 'send, which turns a string into a method call'],
  [:reject, 'x.instance_eval("1")', 'instance_eval'],
  [:reject, 'system("id")', 'a bare Kernel call'],
  [:accept, 'Object.new.instance_eval { def k_mul(l, r); l * r; end; ->(_) { k_mul(2, 3) } }.call(nil);',
   'a program, on the object its helpers are defined on'],
  [:reject, 'Object.new.instance_eval { def k_mul(l, r); l * r; end; ->(_) { exit } }', 'a bare call inside a program'],
  [:reject, 'Object.new.instance_eval { x = 1; ->(_) { x } }', 'a program with more than helpers beside it'],
  [:reject, 'Object.new.instance_eval { ->(_) { Object.new.instance_eval { ->(_) { 1 } } } }', 'instance_eval inside a program'],
  [:reject, 'x.instance_variable_get(:@y)', 'reading a host instance variable by name'],
  [:accept, '_t_Integer = ->(v) { v }; _t_Integer.call(1)',
   'the prefixed local the typedef emitter now writes'],
  [:accept, 'Date.iso8601("2024-01-01", Date::GREGORIAN)', 'an ordinary temporal literal'],
  # Wrapped in a lambda so `s` is a bound local: Ripper reports an unbound
  # bare name as a `vcall` (a method call), which the bare-call rule rejects
  # on purpose. The gate runs on whole programs, where it is always bound.
  [:accept, '->(s) { _m = s.match(/\\#@x (.*)$/) }',
   'the escaped form, which matches the same text'],
  [:accept, '->(v) { raise ".: expected Int, got #{v.inspect}" }',
   'compiler-authored prose over a lambda parameter'],
  [:accept, 'def k_mul(l, r); l * r; end; k_mul(2, 3)',
   'a prelude helper, which is the trusted base'],
  [:reject, '[1].map(&y)', 'a block passed from a variable, which may be a Symbol'],
  [:reject, '[1].map(&:upcase)', 'a Symbol block, which `&` turns into a method call'],
  [:accept, '[1].map(&->(v) { v })', 'a lambda literal block'],
  [:accept, '[1].map(&k_proc(->(v) { v }))', 'a lambda behind the k_proc guard'],
].freeze

if ARGV.first == '--self-test'
  failures = 0
  SELF_TEST.each do |expectation, code, why|
    violations = violations_in(code)
    bad = (expectation == :reject) ? violations.empty? : !violations.empty?
    if bad
      failures += 1
      warn "  ✗ gate self-test: expected to #{expectation} #{why}"
      warn "      #{code}"
      warn "      got #{violations.inspect}"
    end
  end
  if failures.zero?
    puts "Ruby grammar gate: #{SELF_TEST.size} self-tests passed"
    exit 0
  end
  exit 1
end

sources = ARGV.empty? ? [['<stdin>', $stdin.read]] : ARGV.map { |p| [p, File.read(p)] }

failures = 0
checked = 0
sources.each do |name, content|
  content.each_line.with_index(1) do |line, number|
    next if line.strip.empty?
    checked += 1
    violations_in(line).each do |rule, detail|
      failures += 1
      warn "  ✗ #{name}:#{number} [#{rule}] #{detail}"
      warn "      #{line.strip[0, 160]}"
    end
  end
end

if failures.zero?
  puts "Ruby grammar: #{checked} emitted programs, 0 violations"
  exit 0
else
  warn "Ruby grammar: #{checked} emitted programs, #{failures} violations"
  exit 1
end
