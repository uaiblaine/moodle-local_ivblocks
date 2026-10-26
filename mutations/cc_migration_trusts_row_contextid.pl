# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%$contextid = $context ? (int) $context->id : 0;%;
my $to = q%$contextid = (int) $row->contextid > 0 ? (int) $row->contextid : ($context ? (int) $context->id : 0);%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
