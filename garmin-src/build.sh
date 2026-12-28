# One .prg per watch model. The signing key is made fresh here and thrown away.
openssl genrsa -out /tmp/k.pem 4096 2>/dev/null && openssl pkcs8 -topk8 -inform PEM -outform DER -in /tmp/k.pem -out /tmp/k.der -nocrypt || exit 1
mkdir -p out; fail=0
for d in $(grep -o 'iq:product id="[^"]*"' manifest.xml | cut -d'"' -f2); do
  if log=$(monkeyc -f monkey.jungle -d $d -o out/kontour-$d.prg -y /tmp/k.der -r -w 2>&1); then echo "OK $d $(stat -c %s out/kontour-$d.prg)"; [ "$d" = fenix847mm ] && echo "$log"
  else echo "FAIL $d"; echo "$log" | head -40; fail=1; break; fi
done
rm -f out/*.debug.xml /tmp/k.pem /tmp/k.der
exit $fail
