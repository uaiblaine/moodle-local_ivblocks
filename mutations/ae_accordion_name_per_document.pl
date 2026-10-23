# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!'local-ivblocks-' . $itemid . '-' . $groups : false;!;
my $to = q!'local-ivblocks-' . $itemid : false;!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
