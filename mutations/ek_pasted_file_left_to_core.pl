# Literal replacement: q%% interpolates nothing, so the variables stay as written.
my $from = q%$submitted = $this->copy_pasted_files($submitted, $draftitemid);%;
my $to = q%%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
die "pattern not unique\n" if index($_, $from, $i + 1) >= 0;
substr($_, $i, length $from) = $to;
1;
