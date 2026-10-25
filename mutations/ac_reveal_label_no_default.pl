# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%$attrs['label'] !== '' ? $attrs['label'] : get_string('revealdefaultlabel', 'local_ivblocks')%;
my $to = q%$attrs['label']%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
