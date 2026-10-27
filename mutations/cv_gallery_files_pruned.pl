# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%return array_map(fn(array $image): string => self::text($image['src'] ?? null), $images);%;
my $to = q%return [];%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
