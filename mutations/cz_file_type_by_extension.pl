# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%in_array($file->get_mimetype(), $mimetypes, true);%;
my $to = q%in_array(mimeinfo('type', $file->get_filename()), $mimetypes, true);%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
