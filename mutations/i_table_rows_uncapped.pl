# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!foreach (array_slice($content, 0, self::TABLE_MAX_ROWS) as $row) {!;
my $to = q!foreach ($content as $row) {!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
