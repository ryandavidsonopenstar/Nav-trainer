// One run through a course. Saved after every change, so it survives the app closing.
import Toybox.Application;
import Toybox.Lang;
import Toybox.Math;
import Toybox.Time;

class Run {
    var d as Dictionary;

    function initialize(data as Dictionary) { d = data; }

    static function start(course as Dictionary) as Run {
        var now = Time.now().value();
        var r = new Run({
            "id" => "g" + Math.rand().format("%08x") + "-" + now.format("%x"),
            "course" => course, "start" => now, "found" => [], "at" => [], "skips" => [], "misses" => 0
        });
        r.save();
        return r;
    }

    static function load() as Run? {
        var x = Application.Storage.getValue("run");
        return x == null ? null : new Run(x as Dictionary);
    }

    function save() as Void { Application.Storage.setValue("run", d); }
    function course() as Dictionary { return d["course"] as Dictionary; }
    function elapsed() as Number { return Time.now().value() - (d["start"] as Number); }
    function total() as Number { return (course()["lat"] as Array).size(); }
    function found() as Number { return (d["found"] as Array).size(); }
    function target() as Number { return total() - (d["skips"] as Array).size(); }

    function remaining() as Array<Number> {
        var out = [] as Array<Number>;
        for (var i = 0; i < total(); i++) {
            if ((d["found"] as Array).indexOf(i) < 0 && (d["skips"] as Array).indexOf(i) < 0) { out.add(i); }
        }
        return out;
    }

    function skip() as Void {
        var r = remaining();
        if (course()["ordered"] && r.size() > 1) {
            (d["skips"] as Array).add(r[0]);
            save();
        }
    }

    // Yes needs a tight fix inside the circle. No needs the control to be out of reach even allowing
    // for the error. Anything between is unsure and does not count against you.
    // Returns [verdict, control index], verdict 1 yes, -1 no, 0 unsure.
    function judge(lat as Double, lng as Double, acc as Number, pressed as Number) as Array<Number> {
        var c = course();
        var r = remaining();
        if (c["ordered"] && r.size() > 1) { r = [r[0]] as Array<Number>; }
        var near = 1.0e12d;
        var best = -1;
        for (var k = 0; k < r.size(); k++) {
            var i = r[k];
            var m = Core.dist(lat, lng, (c["lat"] as Array)[i] as Double, (c["lng"] as Array)[i] as Double);
            if (m < near) { near = m; best = i; }
        }
        var radius = c["radius"] as Number;
        var tight = acc <= (radius > 20 ? radius : 20);
        if (near <= radius && tight) {
            (d["found"] as Array).add(best);
            (d["at"] as Array).add(pressed);
            save();
            return [1, best];
        }
        if (near > radius + (tight ? 0 : acc)) {
            d["misses"] = (d["misses"] as Number) + 1;
            save();
            return [-1, best];
        }
        return [0, best];
    }

    function result(runner as String, end as Number) as Dictionary {
        var ms = (end - (d["start"] as Number)) * 1000;
        var name = course()["name"] as String;
        return {
            "run_id" => d["id"], "course_key" => course()["key"],
            "course_name" => name.length() > 80 ? name.substring(0, 80) : name,
            "runner" => runner, "time_ms" => ms < 1 ? 1 : ms, "found" => found(), "total" => total(),
            "mode" => "check", "misses" => d["misses"], "peeks" => 0, "assisted" => false
        };
    }
}
