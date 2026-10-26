# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!return str_replace('<a href="', '<a rel="noopener" href="', $html);!;
my $to = q!return $html;!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
