# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!} else if ($host === 'youtube.com' || $host === 'm.youtube.com' || $host === 'youtube-nocookie.com') {!;
my $to = q!} else if (true) {!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
