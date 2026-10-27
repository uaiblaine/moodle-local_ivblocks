# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%if (!self::is_own_file($url, self::$run['contextid'], self::$run['itemid'], $mimetypes, $file)) {%;
my $to = q%if (false) {%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
