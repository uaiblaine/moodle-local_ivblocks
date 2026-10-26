# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%$class = in_array($match[1], self::TEXT_COLOURS, true) ? %;
my $to = q%$class = true ? %;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
