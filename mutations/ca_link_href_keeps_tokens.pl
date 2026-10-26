# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%$href = trim((string) preg_replace('~[\x{E000}\x{E001}]~u', '', $href));%;
my $to = q%$href = trim($href);%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
