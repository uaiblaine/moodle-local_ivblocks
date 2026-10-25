# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$text = self::clean_stored(self::text($node['text'] ?? null));!;
my $to = q!$text = self::text($node['text'] ?? null);!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
