# Literal replacement: q!! interpolates nothing. The frame renders with no sandbox at all, so every provider's
# page runs with the learner's page's full rights (top navigation, forms, popups): the defect the per-service
# sandbox exists to prevent.
my $from = q!sandbox="{{sandbox}}"!;
my $to = q!!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
die "pattern not unique\n" if index($_, $from, $i + 1) >= 0;
substr($_, $i, length $from) = $to;
1;
