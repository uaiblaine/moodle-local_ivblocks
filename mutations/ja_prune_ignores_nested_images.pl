# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!            array_push($sources, ...self::image_sources($child));!;
my $to = q!            $sources = array_merge($sources, ($child['type'] ?? '') === 'image' ? self::image_sources($child) : []);!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
