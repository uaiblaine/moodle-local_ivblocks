# Literal replacement: q~~ interpolates nothing, so the PHP variables stay as written (the code holds '!').
my $from = q~        if (!$this->execute) {
            return count(document::orphan_files($document, $contextid, (int) $row->id, $named));
        }
~;
my $to = q~~;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
