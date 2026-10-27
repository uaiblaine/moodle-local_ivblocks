# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%$first = grapheme_extract($text, 1);%;
my $to = q%$first = $text;%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
