# The button's href is written with a triple stash, so the purified target reaches the page unescaped.
my $from = q%href="{{url}}" rel="noopener">{{text}}</a>%;
my $to = q%href="{{{url}}}" rel="noopener">{{text}}</a>%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
