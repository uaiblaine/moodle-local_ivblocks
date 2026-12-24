# A JS gate, swept by hand (see gates.conf): apply to amd/src/editor/nodes.js, `mdl grunt`, `tests/js/run.sh nodes`.
# Literal replacement: q%% interpolates nothing, so the variables stay as written.
my $from = q%iframe.setAttribute('sandbox', sandbox);%;
my $to = q%iframe.setAttribute('data-sandbox', sandbox);%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
die "pattern not unique\n" if index($_, $from, $i + 1) >= 0;
substr($_, $i, length $from) = $to;
1;
