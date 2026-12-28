which monkeyc monkeydo connectiq simulator Xvfb xvfb-run import xdotool
D=$(find / -type d -path "*ConnectIQ/Devices" 2>/dev/null | head -1); echo "devices in $D"
for d in $(ls $D | grep -Ei "^(fenix|epix|enduro)"); do python3 -c 'import json,sys
j=json.load(open(sys.argv[1]));r=j.get("resolution",{});a={x["type"]:x["memoryLimit"] for x in j.get("appTypes",[])}
print(sys.argv[2],r.get("width"),a.get("watchApp"),j.get("displayName"))' $D/$d/compiler.json $d; done
cat /tester.sh /entrypoint.sh 2>/dev/null | head -80
