# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$title = self::html($data['title'] ?? '', $cleanhtml);
                if (trim($title) === '') {!;
my $to = q!$title = self::html($data['title'] ?? '', $cleanhtml);
                if (false) {!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
