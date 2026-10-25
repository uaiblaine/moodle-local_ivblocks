# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!if (self::type_of($children[0] ?? null) === 'paragraph') {!;
my $to = q!if ($children) {!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
