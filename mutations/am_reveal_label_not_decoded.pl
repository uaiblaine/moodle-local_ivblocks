# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$text = html_entity_decode(strip_tags(self::text($value)), ENT_QUOTES | ENT_HTML5, 'UTF-8');!;
my $to = q!$text = self::text($value);!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
