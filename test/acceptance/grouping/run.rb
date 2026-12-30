# Evaluates every text of one target and prints what each answers.
#   ruby run.rb <cases.json> <out.json>
require 'json'
cases = JSON.parse(File.read(ARGV[0]))['ruby']
answer = lambda do |text|
  begin
    "value #{eval(text).inspect}"
  rescue Exception => e # rubocop:disable Lint/RescueException
    "error #{e.class}"
  end
end
$stderr.reopen(File::NULL) # a text that does not parse warns before it fails
File.write(ARGV[1], JSON.generate(cases.map { |c| [answer.call(c['written']), answer.call(c['grouped'])] }))
