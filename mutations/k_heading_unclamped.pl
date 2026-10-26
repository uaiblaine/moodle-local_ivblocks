# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!in_array($level, self::HEADER_LEVELS, true) ? $level : 2!;
my $to = q!$level ?? 2!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
