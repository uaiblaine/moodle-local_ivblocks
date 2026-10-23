# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!'style' => $ordered ? 'ordered' : 'unordered'!;
my $to = q!'style' => $ordered ? 'ordered' : ($data['style'] ?? 'unordered')!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
