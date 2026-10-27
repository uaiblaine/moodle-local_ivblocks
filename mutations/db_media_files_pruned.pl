# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%$sources[] = self::text($track['src'] ?? null);%;
my $to = q%continue;%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
