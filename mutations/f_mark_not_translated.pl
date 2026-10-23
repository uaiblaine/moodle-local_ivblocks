# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!        $html = preg_replace('~<mark\b[^>]*>~i', '<span class="local-ivblocks-mark">', $html);
!;
my $to = q!!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
