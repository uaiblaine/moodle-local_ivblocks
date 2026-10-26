# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!            if (in_array($tag, self::EDITORJS_SKIPPED, true)) {
                continue;
            }
!;
my $to = q!!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
