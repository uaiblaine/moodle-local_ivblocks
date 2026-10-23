# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%        return $file !== false && !$file->is_external_file() && in_array($file->get_mimetype(), self::IMAGE_MIMETYPES, true);
%;
my $to = q%        return $file !== false && !$file->is_external_file();
%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
