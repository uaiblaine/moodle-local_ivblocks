# Literal replacement: q~~ interpolates nothing, so the PHP variables stay as written (the code holds '!').
my $from = q~        if (!is_array($stored) || !isset($stored['blocks']) || !is_array($stored['blocks'])) {~;
my $to = q~        if (!is_array($stored)) {~;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
