# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
# The cap test in blocks(): a second table of contents is no longer skipped.
my $from = q%self::$run['tocs'] >= self::TOC_MAX%;
my $to = q%self::$run['tocs'] >= 99%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
