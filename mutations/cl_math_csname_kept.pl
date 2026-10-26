# Literal replacement: q%% interpolates nothing but folds two backslashes into one, so each doubled backslash of the PHP
# is written four times. \csname leaves TEX_DROPPED, so the scan keeps it and \csname href\endcsname rebuilds \href.
my $from = q%'\\\\require', '\\\\csname',%;
my $to = q%'\\\\require',%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
