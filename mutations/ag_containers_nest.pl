# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written. A container is let in
# wherever a block may sit (an ivBody, an item, a cell); a table of contents still keeps to the document.
my $from = q%if ($atdocument ? $where !== 'doc' :%;
my $to = q%if ($atdocument ? ($where !== 'doc' && !in_array($type, self::CONTAINER_TYPES, true)) :%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
