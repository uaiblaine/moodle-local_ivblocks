# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!            return self::from_editorjs($document);!;
my $to = q!            return null;!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
