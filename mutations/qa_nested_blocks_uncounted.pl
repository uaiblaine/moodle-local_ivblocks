# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!        if ($counted) {
                self::$run['blocks']++;!;
my $to = q!        if ($where === 'doc') {
                self::$run['blocks']++;!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
