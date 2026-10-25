# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%if ($last < 0 || !$out[$last]['isflipcards']) {%;
my $to = q%if (true) {%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
