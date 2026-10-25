# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!: ($parts['hasbody'] && ($type === 'reveal' || $parts['hastitle'] || $parts['hasimage']));!;
my $to = q!: ($type === 'reveal' || ($parts['hasbody'] && ($parts['hastitle'] || $parts['hasimage'])));!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
