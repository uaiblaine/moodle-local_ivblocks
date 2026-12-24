# A JS gate, swept by hand (see gates.conf): apply to amd/src/editor/paste.js, `mdl grunt`, `tests/js/run.sh paste form`.
# Literal replacement: q%% interpolates nothing, so the variables stay as written.
my $from = q%&& !src.startsWith(PENDING) && !ownFile(src);%;
my $to = q%&& !src.startsWith(PENDING) && !ownFile(src) && src === null;%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
die "pattern not unique\n" if index($_, $from, $i + 1) >= 0;
substr($_, $i, length $from) = $to;
1;
