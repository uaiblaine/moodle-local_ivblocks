# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!'label' => htmlspecialchars(\core_text::substr(trim($label), 0, self::REVEAL_LABEL_MAX), ENT_QUOTES, 'UTF-8'),!;
my $to = q!'label' => \core_text::substr(trim($label), 0, self::REVEAL_LABEL_MAX),!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
