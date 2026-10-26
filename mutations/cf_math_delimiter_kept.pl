# Literal replacement: q%% interpolates nothing but folds two backslashes into one, so each doubled backslash of the PHP
# is written four times. \( leaves TEX_DROPPED, so the scan keeps it.
my $from = q%private const TEX_DROPPED = ['\\\\(', %;
my $to = q%private const TEX_DROPPED = [%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
