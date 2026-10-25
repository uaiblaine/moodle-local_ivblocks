# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!return in_array($align, self::TEXT_ALIGNMENTS, true) ? $align : null;!;
my $to = q!return is_string($align) ? $align : null;!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
