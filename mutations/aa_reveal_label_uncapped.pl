# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!self::plain_field($attrs['label'] ?? null, self::REVEAL_LABEL_MAX)!;
my $to = q!self::plain_field($attrs['label'] ?? null, 0)!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
