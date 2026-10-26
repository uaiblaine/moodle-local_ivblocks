# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
# anchored(): the heading's anchor drops the item id, so two interactions on a page share their anchors.
my $from = q%$anchor = 'ivb-' . $itemid . '-h' . $number;%;
my $to = q%$anchor = 'ivb-' . '-h' . $number;%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
