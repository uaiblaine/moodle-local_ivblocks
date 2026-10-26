# Literal replacement: q%% interpolates nothing but folds two backslashes into one, so each doubled backslash of the PHP
# is written four times. The delimiters are removed by str_replace() before the token scan,
# which reads the second backslash of \\( as the start of \( and leaves a\b of a\\(b.
my $from = q%preg_match_all('~\\\\\\\\(?:[A-Za-z]+|.)|.~su', trim(self::clean_stored(self::text($value))), $matches);%;
my $to = q%preg_match_all('~\\\\\\\\(?:[A-Za-z]+|.)|.~su', str_replace(['\\\\(', '\\\\)', '\\\\[', '\\\\]'], '', trim(self::clean_stored(self::text($value)))), $matches);%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
