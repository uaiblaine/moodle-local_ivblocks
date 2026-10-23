# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$name = $data['exclusive'] ? 'local-ivblocks-' . $itemid . '-' . $groups : false;!;
my $to = q!$name = 'local-ivblocks-' . $itemid . '-' . $groups;!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
