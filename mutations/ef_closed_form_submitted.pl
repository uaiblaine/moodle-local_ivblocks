# A JS gate, swept by hand (see gates.conf): apply to amd/src/fbmain.js, `mdl grunt`, `tests/js/run.sh form`.
# Literal replacement: q%% interpolates nothing, so the variables stay as written.
my $from = q%if (!state.contentInput.isConnected) {%;
my $to = q%if (!state.contentInput) {%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
die "pattern not unique\n" if index($_, $from, $i + 1) >= 0;
substr($_, $i, length $from) = $to;
1;
