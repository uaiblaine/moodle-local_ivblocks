# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%in_array($type, self::CONTAINER_TYPES, true) ? $where !== 'doc' :%;
my $to = q%in_array($type, self::CONTAINER_TYPES, true) ? false :%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
