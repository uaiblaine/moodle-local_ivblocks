# Literal replacement: q%% interpolates nothing but folds two backslashes into one, so each doubled backslash of the PHP
# is written four times. inline_html() writes the TeX of an inline formula unescaped.
my $from = q%$tex = htmlspecialchars('\\\\( ' . $node['attrs']['latex'] . ' \\\\)', ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');%;
my $to = q%$tex = '\\\\( ' . $node['attrs']['latex'] . ' \\\\)';%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
