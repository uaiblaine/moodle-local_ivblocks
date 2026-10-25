# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!        if ($contextid <= 0) {
            throw new \moodle_exception('cli_migratenocontext', 'local_ivblocks');
        }
!;
my $to = q!!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
