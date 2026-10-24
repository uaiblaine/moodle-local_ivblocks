# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$kept['tunes'] = ['imageAlt' => ['text' => $alt]];!;
my $to = q!$kept['tunes'] = [];!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
