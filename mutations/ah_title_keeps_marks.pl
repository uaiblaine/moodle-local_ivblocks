# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!$marks = $title ? [] : self::marks($node['marks'] ?? null);!;
my $to = q!$marks = self::marks($node['marks'] ?? null);!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
