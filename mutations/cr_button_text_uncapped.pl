# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%$text = trim(\core_text::substr(trim(self::clean_stored(self::text($attrs['text'] ?? null))), 0, self::BUTTON_TEXT_MAX));%;
my $to = q%$text = trim(self::clean_stored(self::text($attrs['text'] ?? null)));%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
