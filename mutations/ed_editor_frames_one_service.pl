# Literal replacement: q%% interpolates nothing, so the variables stay as written.
my $from = q%$frames[$service] = embed::frame($service);%;
my $to = q%$frames[$service] = embed::frame('youtube');%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
die "pattern not unique\n" if index($_, $from, $i + 1) >= 0;
substr($_, $i, length $from) = $to;
1;
