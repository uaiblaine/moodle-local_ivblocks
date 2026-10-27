# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%if (preg_match(self::TRACK_LANG_PATTERN, $lang) !== 1) {%;
my $to = q%if (false) {%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
