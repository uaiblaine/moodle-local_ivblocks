# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%return self::is_own_file($url, $contextid, $itemid, self::IMAGE_MIMETYPES, $file);%;
my $to = q%return self::file_path($url) !== null;%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
