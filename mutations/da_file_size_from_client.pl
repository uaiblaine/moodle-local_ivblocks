# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%$size = $file instanceof \stored_file ? (int) $file->get_filesize() : ($attrs['size'] ?? null);%;
my $to = q%$size = $attrs['size'] ?? null;%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
