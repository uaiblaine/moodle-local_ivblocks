# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%$size = $file instanceof \stored_file ? self::stored_size($file) : self::kept_size($image);%;
my $to = q%$size = self::kept_size($image);%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
