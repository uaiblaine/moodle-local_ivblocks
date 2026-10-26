# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!        $where = 'type = :type';!;
my $to = q!        $where = '(type = :type OR 1 = 1)';!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
