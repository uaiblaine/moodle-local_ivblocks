# Literal replacement: q%% interpolates nothing, so the PHP escapes stay as written. Anchored on \x7F, which only
# clean_stored()'s class holds: link_href() has the same two private-use characters before ]~u'.
my $from = q%\x7F\x{E000}\x{E001}]~u'%;
my $to = q%\x7F\x{E000}\x{E001}\x{10000}-\x{10FFFF}]~u'%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
