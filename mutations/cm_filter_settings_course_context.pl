# Literal replacement: q%% interpolates nothing. The filter settings link asks for the capability in the course,
# not in the activity, so a prohibition on the activity no longer withholds it.
my $from = q%has_capability('moodle/filter:manage', $context)%;
my $to = q%has_capability('moodle/filter:manage', $context->get_course_context())%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
