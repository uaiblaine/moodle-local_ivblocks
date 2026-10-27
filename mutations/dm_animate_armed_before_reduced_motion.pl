# A JS gate, swept by hand (see gates.conf): apply to amd/src/animate.js, `mdl grunt`, `tests/js/run.sh animate`.
# The root is armed before the reduced-motion check, so a reader who asked for no motion gets hidden blocks.
# Literal replacement: q!! interpolates nothing.
my $from = q!    // Checked before the root is armed: the armed class is what hides a block.
    const reduced!;
my $to = q!    // Checked before the root is armed: the armed class is what hides a block.
    root.classList.add(ARMED);
    const reduced!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
die "pattern not unique\n" if index($_, $from, $i + 1) >= 0;
substr($_, $i, length $from) = $to;
1;
