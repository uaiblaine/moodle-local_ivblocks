# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!            if ($where === 'doc') {
                $block = self::top_level_attrs($block, self::attrs($node));!;
my $to = q!            if (true) {
                $block = self::top_level_attrs($block, self::attrs($node));!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
die "pattern not unique\n" if index($_, $from, $i + 1) >= 0;
substr($_, $i, length $from) = $to;
1;
