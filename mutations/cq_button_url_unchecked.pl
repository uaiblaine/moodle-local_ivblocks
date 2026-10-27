# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%$url = self::link_href(self::text($attrs['url'] ?? null), true);%;
my $to = q%$url = trim(self::text($attrs['url'] ?? null)) ?: null;%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
