# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
# anchored(): a heading in an accordion, a reveal or a flip card is listed like any other.
my $from = q%$inside = $hidden || in_array($node['type'], self::TOC_HIDDEN_IN, true);%;
my $to = q%$inside = false;%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
