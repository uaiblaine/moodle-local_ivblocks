# Literal replacement: q%% interpolates nothing. math.filter says the filter is on whatever the context's filters.
my $from = q%'filter' => array_key_exists('mathjaxloader', filter_get_active_in_context($context)),%;
my $to = q%'filter' => true,%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
