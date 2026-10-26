# Literal replacement: q%% interpolates nothing but folds two backslashes into one, so each doubled backslash of the PHP
# is written four times. \href leaves TEX_DROPPED, so the scan keeps it.
my $from = q%'\\\\]', '$', '\\\\', '\\\\href', %;
my $to = q%'\\\\]', '$', '\\\\', %;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
