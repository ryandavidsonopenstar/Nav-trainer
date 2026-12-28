# Tests in the simulator, then one .prg per watch model. The signing key is made fresh and thrown away.
openssl genrsa -out /tmp/k.pem 4096 2>/dev/null && openssl pkcs8 -topk8 -inform PEM -outform DER -in /tmp/k.pem -out /tmp/k.der -nocrypt || exit 1
mkdir -p out; fail=0
Xvfb :1 -screen 0 1280x1024x24 >/dev/null 2>&1 & export DISPLAY=:1; sleep 2
simulator >/dev/null 2>&1 & sleep 8
for d in fenix6 fenix7s fenix847mm; do
  monkeyc -f monkey.jungle -d $d -o /tmp/t.prg -y /tmp/k.der --unit-test || exit 1
  res=$(timeout 120 monkeydo /tmp/t.prg $d -t 2>&1); echo "TEST $d"; echo "$res" | tail -40
  echo "$res" | grep -q "^PASSED" || fail=1
done
for d in $(grep -o 'iq:product id="[^"]*"' manifest.xml | cut -d'"' -f2); do
  if log=$(monkeyc -f monkey.jungle -d $d -o out/kontour-$d.prg -y /tmp/k.der -r 2>&1); then echo "OK $d"
  else echo "FAIL $d"; echo "$log" | head -40; fail=1; break; fi
done
rm -f out/*.debug.xml /tmp/k.pem /tmp/k.der
exit $fail
