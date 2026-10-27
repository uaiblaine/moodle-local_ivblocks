# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!'/^[A-Za-z0-9_-]{20,200}$/D'!;
my $to = q!'/^[A-Za-z0-9_-]{20,200}$/'!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
die "pattern not unique\n" if index($_, $from, $i + 1) >= 0;
substr($_, $i, length $from) = $to;
1;
