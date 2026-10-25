# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!\x7F\x{E000}\x{E001}]~u!;
my $to = q!\x7F]~u!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
