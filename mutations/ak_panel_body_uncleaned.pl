# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!'html' => self::clean_inline($data['body']),!;
my $to = q!'html' => $data['body'],!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
