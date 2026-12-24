# A JS gate, swept by hand (see gates.conf): apply to amd/src/animate.js, `mdl grunt`, `tests/js/run.sh animate`.
# Literal replacement: q%% interpolates nothing, so the variables stay as written.
my $from = q%return height > room && room > 0 ? THRESHOLD * room / height : THRESHOLD;%;
my $to = q%return height > room && room > 0 ? THRESHOLD : THRESHOLD;%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
die "pattern not unique\n" if index($_, $from, $i + 1) >= 0;
substr($_, $i, length $from) = $to;
1;
