# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!preg_match('/^[A-Za-z0-9_-]{11}$/D', $id)!;
my $to = q!preg_match('/^[A-Za-z0-9_-]{11}$/', $id)!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
