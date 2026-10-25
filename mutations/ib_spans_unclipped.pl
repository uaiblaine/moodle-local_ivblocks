# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$colspan = min(self::positive($attrs['colspan'] ?? 1), $columns);!;
my $to = q!$colspan = self::positive($attrs['colspan'] ?? 1);!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
