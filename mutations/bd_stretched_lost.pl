# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%'wide' => !empty($data['stretched']),%;
my $to = q%'wide' => false,%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
