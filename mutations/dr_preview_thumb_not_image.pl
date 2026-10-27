# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%if ($image['type'] !== $mimetype || !isset($types[$mimetype])) {%;
my $to = q%if (!isset($types[$image['type']])) {%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
die "pattern not unique\n" if index($_, $from, $i + 1) >= 0;
substr($_, $i, length $from) = $to;
1;
