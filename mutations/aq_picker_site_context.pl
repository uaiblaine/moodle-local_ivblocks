# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$options->context = ['id' => (int) $context->id];!;
my $to = q!$options->context = ['id' => (int) \context_system::instance()->id];!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
