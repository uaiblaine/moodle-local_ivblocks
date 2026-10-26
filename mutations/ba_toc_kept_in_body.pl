# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
# The placement test in blocks(): a table of contents is no longer held to the document's top level.
my $from = q%if ($atdocument ? $where !== 'doc' :%;
my $to = q%if ($atdocument ? $where !== 'doc' && !in_array($type, self::TOC_TYPES, true) :%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
