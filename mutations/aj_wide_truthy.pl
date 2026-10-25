# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%'wide' => ($attrs['wide'] ?? false) === true,%;
my $to = q%'wide' => !empty($attrs['wide']),%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
