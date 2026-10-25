# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!($counted && self::$run['blocks'] >= self::MAX_BLOCKS)!;
my $to = q!false!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
