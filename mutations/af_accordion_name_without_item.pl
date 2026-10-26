# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!'local-ivblocks-' . self::$render['itemid'] . '-' . self::$render['accordions']!;
my $to = q!'local-ivblocks-' . self::$render['accordions']!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
