# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$open = (self::attrs($panel)['open'] ?? false) === true;!;
my $to = q!$open = true;!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
