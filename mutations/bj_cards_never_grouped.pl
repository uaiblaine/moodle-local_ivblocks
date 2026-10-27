# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written. Every flip card starts a
# grid of its own, so consecutive cards are never grouped.
my $from = q%if ($apart || $last < 0 || !$out[$last]['isflipcards']) {%;
my $to = q%if (true) {%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
