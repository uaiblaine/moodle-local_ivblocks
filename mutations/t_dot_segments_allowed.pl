# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$relative === '' || array_intersect(explode('/', $relative), ['.', '..'])!;
my $to = q!$relative === ''!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
