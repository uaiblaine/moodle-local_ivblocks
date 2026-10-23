# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$label = html_entity_decode(strip_tags(self::text($data['label'] ?? '')), ENT_QUOTES | ENT_HTML5, 'UTF-8');!;
my $to = q!$label = self::text($data['label'] ?? '');!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
