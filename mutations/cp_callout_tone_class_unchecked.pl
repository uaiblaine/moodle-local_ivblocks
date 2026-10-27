# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%'calloutclasses' => self::CALLOUT_CLASSES[$attrs['tone'] ?? self::CALLOUT_DEFAULT_TONE],%;
my $to = q%'calloutclasses' => 'alert alert-' . ($attrs['tone'] ?? self::CALLOUT_DEFAULT_TONE),%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
