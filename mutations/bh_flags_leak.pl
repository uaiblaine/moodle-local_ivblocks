# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!return array_merge(array_fill_keys(self::RENDER_FLAGS, false), [$flag => true], $values);!;
my $to = q!return array_merge([$flag => true], $values);!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
