# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written. The purifier is skipped for
# every link target, on save as on render, and for a button's href too ($purify).
my $from = q%        if (!$purify && !self::$run['clean']) {
            return $href;
        }%;
my $to = q%        return $href;%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
