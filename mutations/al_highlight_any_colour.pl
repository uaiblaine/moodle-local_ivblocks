# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%$kept['highlight'] = in_array($color, self::HIGHLIGHT_COLOURS, true)%;
my $to = q%$kept['highlight'] = $color !== ''%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
