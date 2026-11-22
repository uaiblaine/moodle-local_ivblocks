# Literal replacement: q%% interpolates nothing, so the PHP variables stay as written.
my $from = q%'CURLOPT_HTTP_CONTENT_DECODING' => 0,%;
my $to = q%'CURLOPT_HTTP_CONTENT_DECODING' => 1,%;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
die "pattern not unique\n" if index($_, $from, $i + 1) >= 0;
substr($_, $i, length $from) = $to;
1;
