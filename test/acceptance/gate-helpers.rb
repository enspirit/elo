#!/usr/bin/env ruby
# frozen_string_literal: true

# What the Ruby helpers may reach.
#
# gate-ruby.rb holds the emitted expression to a grammar and exempts the
# helpers, where the guarded reads live. The helpers are also where a value
# somebody else chose meets Ruby's own methods, so what they call is a list
# too: no `eval`, `send`, `system`, `open`, `const_get`, `require`, no
# backquote, no constant but these. Adding a name is a decision about what a
# helper may reach.
#
# Usage: gate-helpers.rb <file>, the source of every helper.

require 'ripper'

# change, getlocal, in_time_zone, zone, now and TimeZone are one timezone per program: k_now reads
# the clock, and k_wall says in the timezone of the program what an instant is.
# new_start, start and GREGORIAN are the mark of a calendar date of Elo, and
# local, sec, sec_fraction, Rational and the rest of its parts what it takes to
# give a host the instant it is. compare_by_identity and equal? convert once a
# value that stands at two places. Thread.current holds how many functions of
# the program are running, on the thread that runs it (k_enter).
# SystemStackError is rescued there: a Fiber has less stack than maxRunDepth takes.
# dig and has_attribute? are asked of an object of the host by k_attributes alone, the
# ready-made dig of a compile with dig: 'attributes'.
METHODS = %w[
  dig has_attribute?
  === abs ajd all? any? bit_length call captures change compare_by_identity current day chars chr class compact define_singleton_method
  dup each each_key each_value each_with_index empty? equal? escape exclude_end? fdiv finite? first
  flatten floor getlocal getutc gsub hour in_time_zone include? index inspect instance_of? is_a? iso8601 join key? keys
  last length ljust local log2 map match match? max merge min minute month at utc begin end new new_offset new_start nil? now offset
  parse parts build pop push reduce respond_to? rjust round scan sec sec_fraction seconds select sort
  sort_by split sqrt start strftime strip sub sum to_date to_datetime to_f to_i to_s
  to_sym to_time transform_values utc_offset valid_date? value year zone
].freeze
CONSTANTS = %w[
  ActiveSupport ArgumentError Array Date DateTime Duration Encoding Float GREGORIAN Hash
  Integer JSON Math Numeric ParserError Proc Range Rational Regexp StandardError
  String Symbol SystemStackError Thread Time TimeZone UTF_8
].freeze
FUNCTIONS = %w[lambda raise Rational].freeze
# A duration answers `is_a?` for the number it wraps: `P2D.is_a?(Integer)`.
NUMBERS = %w[Integer Float Numeric].freeze

def violations(source)
  tree = Ripper.sexp(source)
  return ['does not parse'] if tree.nil?

  own = source.scan(/^\s*def (\w+[?!]?)/).flatten
  found = []
  walk = lambda do |node|
    next unless node.is_a?(Array)

    case node[0]
    when :call, :command_call
      name = node[3].is_a?(Array) ? node[3][1] : node[3].to_s
      found << "method #{name}" unless METHODS.include?(name)
    when :method_add_arg
      callee = node[1]
      if callee[0] == :call && callee[3].is_a?(Array) && callee[3][1] == 'is_a?' &&
         NUMBERS.any? { |n| node[2].inspect.include?("[:@const, \"#{n}\"") }
        found << 'is_a? of a number, which a duration answers too: use ==='
      end
    when :fcall, :vcall, :command
      name = node[1][1]
      found << "function #{name}" unless FUNCTIONS.include?(name) || own.include?(name)
    when :@const
      found << "constant #{node[1]}" unless CONSTANTS.include?(node[1])
    when :xstring_literal, :alias, :undef, :@gvar, :@cvar, :@ivar, :class, :module, :sclass, :defs
      found << node[0].to_s
    end
    node.each(&walk)
  end
  walk.call(tree)
  found.uniq
end

BAD = [
  'def k(x) x.send(:y) end', 'def k(x) eval(x) end', 'def k(x) `ls` end', 'def k(x) system x end',
  'def k(x) Kernel.exec(x) end', 'def k(x) Object.const_get(x) end', 'def k(x) File.read(x) end',
  'def k(x) open(x) end', 'def k(x) x.instance_eval("y") end', 'def k(x) $stdout end',
  'def k(x) x.is_a?(Integer) end', 'def k(x) x.public_send(*x) end'
].freeze
missed = BAD.select { |source| violations(source).empty? }
abort "Ruby helpers gate: accepts #{missed.join(' | ')}" unless missed.empty?

found = violations(File.read(ARGV.fetch(0), encoding: 'UTF-8'))
found.each { |v| puts "  ✗ #{v} is not on the list of what a Ruby helper may reach" }
puts "Ruby helpers: #{BAD.length} self-tests passed, #{found.length} violations"
exit(found.empty? ? 0 : 1)
