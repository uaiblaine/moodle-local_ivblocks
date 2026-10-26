# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$cards = $type === 'flipcard' ? $cards + 1 : 0;!;
my $to = q!$cards += $type === 'flipcard' ? 1 : 0;!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
