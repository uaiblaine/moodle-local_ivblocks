# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$run = $lasttype === $block['type'] ? $run + 1 : 1;!;
my $to = q!$run = $run + 1;!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
