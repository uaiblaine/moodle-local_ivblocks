# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!if ($block === null || ($counted && self::is_blank($block))) {!;
my $to = q!if ($block === null) {!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
