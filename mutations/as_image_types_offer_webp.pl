# Literal replacement: q!! interpolates nothing, so the PHP variables stay as written.
my $from = q!                $types[$mimetype][] = '.' . $extension;
            }
        }
        return $types;!;
my $to = q!                $types[$mimetype][] = '.' . $extension;
            }
        }
        return $types + ['image/webp' => ['.webp']];!;
my $i = index($_, $from);
die "pattern not found\n" if $i < 0;
substr($_, $i, length $from) = $to;
