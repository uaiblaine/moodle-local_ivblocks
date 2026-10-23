# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!if (trim($front) === '' || trim($back) === '') {!;
my $to = q!if (trim($front) === '') {!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
