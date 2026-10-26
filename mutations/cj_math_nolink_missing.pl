# Literal replacement: q%% interpolates nothing. clean_inline() expands an inline formula's token without `nolink`.
my $from = q%'<span class="local-ivblocks-math nolink">'%;
my $to = q%'<span class="local-ivblocks-math">'%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
