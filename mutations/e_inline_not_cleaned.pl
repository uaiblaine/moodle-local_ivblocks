# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!        $html = clean_text($html, FORMAT_HTML);
        $html = preg_replace_callback(!;
my $to = q!        $html = preg_replace_callback(!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
