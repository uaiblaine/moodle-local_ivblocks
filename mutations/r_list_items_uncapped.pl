# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!foreach (array_slice($items, 0, self::LIST_MAX_ITEMS) as $item) {!;
my $to = q!foreach ($items as $item) {!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
