// Course and scoring logic. Must match index.html, or results land on the wrong leaderboard.
import Toybox.Lang;
import Toybox.Math;
import Toybox.StringUtil;

module Core {
    function ushr(x as Number, n as Number) as Number {
        return (x >> n) & (0x7fffffff >> (n - 1));
    }

    function hash(s as String, seed as Number) as String {
        var h1 = 0xdeadbeef ^ seed;
        var h2 = 0x41c6ce57 ^ seed;
        var cs = s.toCharArray();
        for (var i = 0; i < cs.size(); i++) {
            var ch = cs[i].toNumber();
            h1 = (h1 ^ ch) * 0x9e3779b1;   // 2654435761
            h2 = (h2 ^ ch) * 0x5f356495;   // 1597334677
        }
        h1 = (h1 ^ ushr(h1, 16)) * 0x85ebca6b;
        h1 ^= (h2 ^ ushr(h2, 13)) * 0xc2b2ae35;
        h2 = (h2 ^ ushr(h2, 16)) * 0x85ebca6b;
        h2 ^= (h1 ^ ushr(h1, 13)) * 0xc2b2ae35;
        return (h2 & 0x1fffff).format("%06x") + h1.format("%08x");
    }

    function split(s as String, sep as String) as Array<String> {
        var out = [] as Array<String>;
        var i = s.find(sep);
        while (i != null) {
            out.add(s.substring(0, i) as String);
            s = s.substring(i + 1, s.length()) as String;
            i = s.find(sep);
        }
        out.add(s);
        return out;
    }

    // undo URL encoding, including multi-byte characters such as macrons
    function unescape(s as String, max as Number) as String {
        var src = s.toUtf8Array();
        var b = []b;
        for (var i = 0; i < src.size(); i++) {
            var c = src[i];
            if (c == 43) { c = 32; }
            else if (c == 37 && i + 2 < src.size()) {
                var hex = StringUtil.utf8ArrayToString([src[i + 1], src[i + 2]]);
                var v = hex.toNumberWithBase(16);
                if (v != null) { c = v; i += 2; }
            }
            b.add(c);
        }
        if (b.size() == 0) { return ""; }
        var out = StringUtil.convertEncodedString(b, {
            :fromRepresentation => StringUtil.REPRESENTATION_BYTE_ARRAY,
            :toRepresentation => StringUtil.REPRESENTATION_STRING_PLAIN_TEXT
        }) as String;
        return out.length() > max ? out.substring(0, max) as String : out;
    }

    // "name|ordered|radius|points|notes|start", points as base-36 steps from the one before
    function decode(payload as String) as Dictionary? {
        var f = split(payload, "|");
        if (f.size() < 4) { return null; }
        var a = 0;
        var b = 0;
        var pts = split(f[3], "_");
        var notes = f.size() > 4 ? split(f[4], "^") : [] as Array<String>;
        var lat = [];
        var lng = [];
        var names = [];
        if (f.size() > 5 && !f[5].equals("")) { pts.add(f[5]); }
        var start = null;
        for (var i = 0; i < pts.size(); i++) {
            var d = split(pts[i], ".");
            if (d.size() != 2) { return null; }
            var y = d[0].toNumberWithBase(36);
            var x = d[1].toNumberWithBase(36);
            if (y == null || x == null) { return null; }
            a += y;
            b += x;
            var p = [a.toDouble() / 100000.0d, b.toDouble() / 100000.0d];
            if (f.size() > 5 && !f[5].equals("") && i == pts.size() - 1) { start = p; }
            else {
                lat.add(p[0]);
                lng.add(p[1]);
                names.add(i < notes.size() ? unescape(notes[i], 60) : "");
            }
        }
        var ordered = f[1].equals("1");
        var radius = f[2].toNumber();
        if (radius == null) { radius = 25; }
        radius = radius < 5 ? 5 : (radius > 500 ? 500 : radius);
        var key = (ordered ? "1" : "0") + "|" + radius + "|";
        for (var i = 0; i < lat.size(); i++) {
            key += (i > 0 ? ";" : "") + (lat[i] as Double).format("%.5f") + "," + (lng[i] as Double).format("%.5f");
        }
        if (start != null) { key += "|S" + (start[0] as Double).format("%.5f") + "," + (start[1] as Double).format("%.5f"); }
        var name = unescape(f[0], 60);
        return {
            "name" => name.equals("") ? "Course" : name, "ordered" => ordered, "radius" => radius,
            "lat" => lat, "lng" => lng, "notes" => names, "key" => hash(key, 1) + hash(key, 2)
        };
    }

    function dist(a as Double, b as Double, c as Double, d as Double) as Double {
        var r = Math.PI / 180.0d;
        var p = Math.sin((c - a) * r / 2);
        var q = Math.sin((d - b) * r / 2);
        var x = p * p + Math.cos(a * r) * Math.cos(c * r) * q * q;
        return 2 * 6371000 * Math.asin(Math.sqrt(x));
    }

    function clock(seconds as Number) as String {
        var h = seconds / 3600;
        var m = (seconds % 3600) / 60;
        var s = seconds % 60;
        return h > 0 ? h + ":" + m.format("%02d") + ":" + s.format("%02d") : m + ":" + s.format("%02d");
    }
}
