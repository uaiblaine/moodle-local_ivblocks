# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!        return self::ANIMATION_CLASSES[$block['attrs']['animate'] ?? ''] ?? false;!;
my $to = q!        return 'local-ivblocks-anim local-ivblocks-anim-' . ($block['attrs']['animate'] ?? '');!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
die "pattern not unique\n" if index($_, $from, $i + 1) >= 0;
substr($_, $i, length $from) = $to;
1;
