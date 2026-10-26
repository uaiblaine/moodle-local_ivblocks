# Literal replacement: q%% interpolates nothing. The cap's check in tex() goes; empty TeX still drops the formula.
my $from = q%if ($tex === '' || \core_text::strlen($tex) > self::MATH_MAX) {%;
my $to = q%if ($tex === '') {%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
