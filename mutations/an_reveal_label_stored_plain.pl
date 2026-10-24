# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!return htmlspecialchars(\core_text::substr(trim($text), 0, $max), ENT_QUOTES, 'UTF-8');!;
my $to = q!return \core_text::substr(trim($text), 0, $max);!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
