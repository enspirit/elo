# Runs the matrix on Ruby. See run.js for what an outcome is.
require 'json'
require 'date'
require 'active_support/all'
require 'bigdecimal'

MATRIX = JSON.parse(File.read(ARGV[0]))
MINE = MATRIX['targets']['ruby']
eval(MINE['prelude'].lines.reject { |line| line =~ /^require/ }.join, TOPLEVEL_BINDING)

def number(x)
  return x.to_s unless x.to_f.finite?
  y = ('%.9g' % x).to_f
  y == y.to_i ? y.to_i.to_s : y.to_s
end

def show(v)
  return 'DUR' + number(v.to_f * 1000) if ActiveSupport::Duration === v
  case v
  when nil then 'null'
  when Numeric then number(v)
  when String then v.to_json
  when true, false then v.to_s
  when Proc, Method then 'FN'
  when Array then '[' + v.map { |x| show(x) }.join(',') + ']'
  when Hash then '{' + v.map { |k, x| "#{k}:#{show(x)}" }.join(',') + '}'
  when Range then 'IV'
  when DateTime, Time then 'DT' + number(v.to_time.to_f * 1000)
  when Date then 'DT' + number(DateTime.new(v.year, v.month, v.day).to_time.to_f * 1000)
  else 'OBJECT ' + v.class.to_s
  end
end

load_value = ->(code) { eval(code).call(nil) }
values = MINE['values'].map(&load_value)
values3 = MINE['values3'].map(&load_value)
outcome = lambda do |&call|
  begin
    show(call.call)
  rescue Exception => e
    if e.respond_to?(:kind) && e.kind then "!#{e.kind}"
    elsif e.instance_of?(RuntimeError) || e.instance_of?(StandardError) then '!refused'
    else "!native #{e.class} #{e.message[0, 90]}"
    end
  end
end
combinations = lambda do |arity|
  pool = arity == 3 ? values3 : values
  pool.product(*([pool] * (arity - 1)))
end
# A decimal from the host is a Float: the call answers what it answers on the float.
decimal = []
# With the float zero for the integer one: a decimal zero is a Float.
zero = ->(a) { Integer === a && a == 0 }
as_floats = ->(args) { args.map { |a| zero.call(a) ? 0.0 : a } }
# All of the floats, or one: a decimal next to a float is another case.
as_decimal = ->(args, only = nil) { as_floats.call(args).each_with_index.map { |a, i| Float === a && (only.nil? || only == i) ? BigDecimal(a.to_s) : a } }
decimals = lambda do |name, arity, expected, &call|
  combinations.call(arity).each_with_index do |args, i|
    next unless args.any? { |a| Float === a || zero.call(a) }
    on_float = args.any?(&zero) ? outcome.call { call.call(as_floats.call(args)) } : expected[i]
    alone = arity > 1 ? as_floats.call(args).each_index.select { |p| Float === as_floats.call(args)[p] } : []
    ([nil] + alone).each do |only|
      got = outcome.call { call.call(as_decimal.call(args, only)) }
      decimal << "#{only && "operand #{only + 1} a decimal, "}#{name} given #{as_floats.call(args).map { |a| show(a) }.join(', ')}: #{got[0, 60]}, and #{on_float[0, 40]} on the float" if got != on_float
    end
  end
end
out = MATRIX['calls'].each_with_index.map do |call, index|
  fn = begin
    load_value.call(MINE['calls'][index])
  rescue SyntaxError => e
    # Code the target cannot read is the host's own error on every combination.
    ->(*) { raise e }
  end
  row = combinations.call(call['arity']).map { |args| outcome.call { fn.call(*args) } }
  decimals.call(call['name'], call['arity'], row) { |args| fn.call(*args) }
  row
end
# The same calls compiled with their operands declared: the operands are the fields of the input.
declared = MATRIX['calls'].each_with_index.map do |call, index|
  MINE['declared'][index].zip(MINE['modes'][index]).map do |code, mode|
    fn = eval(code)
    row = combinations.call(call['arity']).map { |a, b, c| outcome.call { fn.call({ a: a, b: b, c: c }) } }
    # A trusted input holds what its type converts to, and no decimal.
    decimals.call(call['name'] + ' declared', call['arity'], row) { |(a, b, c)| fn.call({ a: a, b: b, c: c }) } unless mode == 'trusted'
    row
  end
end
File.write(ARGV[1], { calls: out, declared: declared, decimal: decimal }.to_json)
