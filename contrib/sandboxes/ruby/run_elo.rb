# Ruby resource sandbox for compiled Elo.
#
# Compile with Elo (`node bin/eloc -e '<expr>' -t ruby`), then run the emitted
# lambda here, in a forked child bounded by CPU, address-space, and wall-clock
# limits. The answer travels back over a pipe as JSON: the host parses data, and
# never rebuilds an object the child sent, as Marshal would.
#
#   require_relative 'run_elo'
#   run_elo('->(_) { _ * 2 }', 21)        # => 42
#
# Starting point; run the child as a low-privilege user and tune the limits.
require 'json'
require 'timeout'

def run_elo(src, input, cpu_s: 1, mem_mb: 512, wall_s: 2, max_answer: 10_000_000)
  reader, writer = IO.pipe

  pid = fork do
    reader.close
    # The host's environment holds its secrets, and no program needs it. The child
    # is a fork, so the memory of the host is still there: see the README.
    # The time zone stays, or TODAY would be another day than the host's.
    ENV.replace(ENV.slice('TZ'))
    begin
      # Best-effort: RLIMIT_AS is a Linux lever (macOS rejects it); the
      # wall-clock reaper below is the cross-platform backstop. The interpreter
      # is already mapped (fork copied it), so these bound further growth, not
      # the baseline — keep mem_mb generous.
      [[Process::RLIMIT_CPU, cpu_s], [Process::RLIMIT_AS, mem_mb * 1024 * 1024]].each do |res, lim|
        begin
          Process.setrlimit(res, lim)
        rescue StandardError
          # platform does not support this limit
        end
      end
      fn = eval(src) # rubocop:disable Security/Eval -- src is trusted Elo output
      # In a list, because some versions of JSON refuse a bare value.
      answer = JSON.generate([fn.call(input)], allow_nan: true, max_nesting: 0)
      raise "the answer is longer than #{max_answer} characters" if answer.length > max_answer

      writer.write("ok #{answer}")
    rescue Exception => e # rubocop:disable Lint/RescueException -- report anything the child hits
      writer.write("err #{e.class}: #{e.message[0, 1000]}")
    ensure
      writer.close
      # Not exit: the handlers the host registered with at_exit are the host's.
      exit!(0)
    end
  end

  writer.close
  begin
    status, payload = Timeout.timeout(wall_s) do
      # Blocks until the child closes the pipe. JSON is UTF-8 whatever the locale.
      data = reader.read.force_encoding(Encoding::UTF_8).scrub
      Process.waitpid(pid)
      data.empty? ? ['err', 'no output (killed by a resource limit?)'] : data.split(' ', 2)
    end
    raise "Elo: #{payload}" if status != 'ok'

    JSON.parse(payload, symbolize_names: true, allow_nan: true, max_nesting: false)[0]
  rescue Timeout::Error
    # Killed only while it is still our child: once reaped, its pid is gone, or
    # is another process.
    begin
      unless Process.waitpid(pid, Process::WNOHANG)
        Process.kill('KILL', pid)
        Process.waitpid(pid)
      end
    rescue Errno::ECHILD
      # It ended, and was reaped, just as its time was up.
    end
    raise 'Elo: evaluation timed out'
  ensure
    reader.close
  end
end

if __FILE__ == $PROGRAM_NAME
  # Collected and reported together, so that one run says everything that fails.
  failed = []
  check = ->(what, ok) { failed << what unless ok }
  refused = lambda do |src, pattern, **limits|
    run_elo(src, nil, **limits)
    false
  rescue RuntimeError => e
    e.message.match?(pattern)
  end

  check.call('a number', run_elo('->(_) { _ * 2 }', 21) == 42)
  check.call('a string', run_elo("->(_) { _ + '!' }", 'hi') == 'hi!')
  check.call('a record keeps its symbol keys', run_elo('->(_) { { a: [1, nil, true] } }', nil) == { a: [1, nil, true] })
  check.call('a text outside ASCII', run_elo('->(_) { 233.chr(Encoding::UTF_8) }', nil) == 233.chr(Encoding::UTF_8))
  check.call('a failure is reported', refused.call("->(_) { raise 'no' }", /no/))
  check.call('a runaway is killed', refused.call('->(_) { loop {} }', /timed out|no output/, wall_s: 1))

  # The child may end by itself just as its time is up: here, the time runs out
  # once it is reaped and before the answer is returned.
  slow = Module.new do
    def waitpid(pid, flags = 0) = super.tap { sleep 1 if flags.zero? }
  end
  Process.singleton_class.prepend(slow)
  check.call('a child that is gone when its time is up', begin
    refused.call('->(_) { 1 }', /timed out/, wall_s: 0.5)
  rescue SystemCallError
    false
  end)
  slow.send(:remove_method, :waitpid)

  # The answer is data: what the child sends is parsed, never unmarshalled into
  # objects of the host.
  Point = Struct.new(:x)
  check.call('an object of the host is not rebuilt', !run_elo('->(_) { Point.new(1) }', nil).is_a?(Point))

  # A small answer that is large once written out is refused.
  check.call('a large answer is refused', refused.call("->(_) { s = 'a' * 1_000_000; [s] * 20 }", /answer is longer/))

  # The child is a fork: it must not run what the host does when it ends, nor
  # see the secrets of its environment.
  ENV['ELO_SANDBOX_SECRET'] = 'x'
  check.call('the environment is empty', run_elo("->(_) { ENV['ELO_SANDBOX_SECRET'] }", nil).nil?)
  host = Process.pid
  ended_r, ended_w = IO.pipe
  at_exit { ended_w.write('x') if Process.pid != host }
  run_elo('->(_) { 1 }', nil)
  ended_w.close
  check.call("the host's at_exit does not run in the child", ended_r.read.empty?)

  abort "ruby sandbox FAILED: #{failed.join('; ')}" unless failed.empty?
  puts 'ruby sandbox: OK'
end
