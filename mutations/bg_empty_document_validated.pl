# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!if ($document === null || empty($document['content'])) {!;
my $to = q!if ($document === null) {!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
