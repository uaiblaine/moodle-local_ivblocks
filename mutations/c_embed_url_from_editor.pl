# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!'embed' => embed::player_url($service, $id),!;
my $to = q!'embed' => self::text($data['embed'] ?? ''),!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
