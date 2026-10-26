# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!        $ordered = [];
        foreach (array_keys(self::MARK_ATTRS) as $type) {!;
my $to = q!        return array_values($kept);
        $ordered = [];
        foreach (array_keys(self::MARK_ATTRS) as $type) {!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
