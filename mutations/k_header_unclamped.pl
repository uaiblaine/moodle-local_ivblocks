# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!'level' => max(min(self::HEADER_LEVELS), min(max(self::HEADER_LEVELS), (int) ($data['level'] ?? 2))),!;
my $to = q!'level' => (int) ($data['level'] ?? 2),!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
