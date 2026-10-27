# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!\.h5p\.com$/D'!;
my $to = q!\.h5p\.com/'!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
1;
