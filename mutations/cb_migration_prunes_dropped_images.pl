# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%return document::prune_files($document, $contextid, (int) $row->id, $named);%;
my $to = q%return document::prune_files($document, $contextid, (int) $row->id);%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
