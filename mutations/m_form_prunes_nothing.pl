# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!        document::prune_files($document, (int) $fromform->contextid, (int) $fromform->id);
!;
my $to = q!!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
