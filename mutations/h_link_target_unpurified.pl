# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%        if (!self::$run['clean']) {
            return $href;
        }%;
my $to = q%        return $href;%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
