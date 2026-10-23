# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$args->return_types = FILE_INTERNAL;!;
my $to = q!$args->return_types = FILE_INTERNAL | FILE_REFERENCE | FILE_EXTERNAL;!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
