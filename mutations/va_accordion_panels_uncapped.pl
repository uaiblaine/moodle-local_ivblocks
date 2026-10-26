# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!            if (count($panels) >= self::ACCORDION_MAX_PANELS) {!;
my $to = q!            if (false) {!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
