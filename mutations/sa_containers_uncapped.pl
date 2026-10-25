# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$max = $where === 'doc' ? self::MAX_BLOCKS : self::CONTAINER_MAX_BLOCKS;!;
my $to = q!$max = self::MAX_BLOCKS;!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
