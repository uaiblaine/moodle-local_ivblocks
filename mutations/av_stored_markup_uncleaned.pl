# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!return $clean ? self::clean_stored($text) : $text;!;
my $to = q!return $text;!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
