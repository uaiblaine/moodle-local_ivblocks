# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$args->accepted_types = array_merge(...array_values(document::image_types()));!;
my $to = q!$args->accepted_types = array_merge(['.svg'], ...array_values(document::image_types()));!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
