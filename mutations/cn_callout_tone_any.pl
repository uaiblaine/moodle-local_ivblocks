# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%if (in_array($tone, self::CALLOUT_TONES, true) && $tone !== self::CALLOUT_DEFAULT_TONE) {%;
my $to = q%if ($tone !== '' && $tone !== self::CALLOUT_DEFAULT_TONE) {%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
