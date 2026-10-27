# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!                    'service' => $service,
                    'id' => $id,
                    'caption' => self::plain_field($attrs['caption'] ?? null, 0),!;
my $to = q!                    'service' => $service,
                    'id' => self::text($attrs['src'] ?? $id),
                    'caption' => self::plain_field($attrs['caption'] ?? null, 0),!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
die "pattern not unique\n" if index($_, $from, $i + 1) >= 0;
substr($_, $i, length $from) = $to;
1;
