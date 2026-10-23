# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!\core_text::substr(trim(self::text($data['label'] ?? '')), 0, self::REVEAL_LABEL_MAX)!;
my $to = q!trim(self::text($data['label'] ?? ''))!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
