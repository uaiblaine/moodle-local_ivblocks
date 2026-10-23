# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!        $options->templates = $PAGE->get_renderer('core', 'files')->filepicker_js_templates();
!;
my $to = q!!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
