# Literal replacement: q%% interpolates nothing, so the variables stay as written.
my $from = q%if (!$held || $held->get_contenthash() !== $source->get_contenthash()) {%;
my $to = q%if (!$held) {%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
die "pattern not unique\n" if index($_, $from, $i + 1) >= 0;
substr($_, $i, length $from) = $to;
1;
