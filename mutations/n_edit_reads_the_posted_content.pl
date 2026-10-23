# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!        $stored = '';
        if ($itemid > 0) {!;
my $to = q!        $stored = (string) $data->contentform;
        if (false) {!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
