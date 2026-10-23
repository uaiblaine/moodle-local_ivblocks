# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!'backhtml' => self::clean_inline($data['back']),!;
my $to = q!'backhtml' => $data['back'],!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
