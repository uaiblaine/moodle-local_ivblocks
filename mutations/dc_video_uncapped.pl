# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%self::group_mimetypes(self::VIDEO_GROUP), self::VIDEO_MAX_BYTES)%;
my $to = q%self::group_mimetypes(self::VIDEO_GROUP), 0)%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
