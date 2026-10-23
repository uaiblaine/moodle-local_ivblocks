# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!json_encode($document, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)!;
my $to = q!json_encode($document, JSON_UNESCAPED_UNICODE)!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
