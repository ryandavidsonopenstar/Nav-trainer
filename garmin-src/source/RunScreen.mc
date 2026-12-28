import Toybox.Application;
import Toybox.Attention;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.Position;
import Toybox.Time;
import Toybox.Timer;
import Toybox.WatchUi;

class RunView extends WatchUi.View {
    var run as Run;
    var timer as Timer.Timer;
    var seen as Array = [];      // recent fixes: [lat, lng, when, quality]
    var pressed as Number? = null;
    var big as String = "";
    var sub as String = "";
    var color as Number = 0;
    var until as Number = 0;

    function initialize(r as Run) {
        View.initialize();
        run = r;
        timer = new Timer.Timer();
    }

    function onShow() as Void {
        Position.enableLocationEvents(Position.LOCATION_CONTINUOUS, method(:onPosition));
        timer.start(method(:onTick), 500, true);
    }

    function onHide() as Void { timer.stop(); }

    function onPosition(info as Position.Info) as Void {
        if (info.position == null || info.accuracy < Position.QUALITY_POOR) { return; }
        var p = info.position.toDegrees();
        seen.add([p[0], p[1], Time.now().value(), info.accuracy]);
        if (seen.size() > 10) { seen = seen.slice(seen.size() - 10, null); }
    }

    // one short buzz; Garmin vibrations always stop by themselves
    function buzz(ms as Number) as Void {
        if (Attention has :vibrate) { Attention.vibrate([new Attention.VibeProfile(80, ms)]); }
    }

    function check() as Void {
        if (pressed != null || until > 0) { return; }
        pressed = Time.now().value();
        buzz(100);
        WatchUi.requestUpdate();
    }

    function onTick() as Void {
        var now = Time.now().value();
        if (pressed != null) {
            // use fixes from after the press, so GPS has caught up with where you stopped
            var use = [];
            for (var i = 0; i < seen.size(); i++) {
                if (seen[i][2] > pressed) { use.add(seen[i]); }
            }
            if (use.size() >= 3) { verdict(use); }
            else if (now - pressed > 25) { verdict(null); }
        }
        if (until > 0 && now >= until) { closeResult(); }
        WatchUi.requestUpdate();
    }

    function verdict(use as Array?) as Void {
        var t = pressed as Number;
        pressed = null;
        if (use == null) { show("No GPS", "Not counted", 0xffaa00, 400); return; }
        var lat = 0.0d;
        var lng = 0.0d;
        var quality = Position.QUALITY_GOOD;
        for (var i = 0; i < use.size(); i++) {
            lat += use[i][0];
            lng += use[i][1];
            if (use[i][3] < quality) { quality = use[i][3]; }
        }
        lat /= use.size();
        lng /= use.size();
        var spread = 0.0d;
        for (var i = 0; i < use.size(); i++) {
            var m = Core.dist(lat, lng, use[i][0], use[i][1]);
            if (m > spread) { spread = m; }
        }
        // Garmin grades a fix rather than giving metres, so this is a cautious estimate
        var acc = (quality >= Position.QUALITY_GOOD ? 8 : (quality >= Position.QUALITY_USABLE ? 15 : 45)) + spread.toNumber();
        var v = run.judge(lat, lng, acc, t);
        if (v[0] == 1) {
            show("" + (v[1] + 1), "You're there", 0x00aa55, 1000);
            if (run.remaining().size() == 0) { big = "Finished"; }
        } else if (v[0] == -1) {
            show("Not here", run.d["misses"] + " wrong", 0xaa0000, 600);
        } else {
            show("Too close", "Not counted", 0xffaa00, 400);
        }
    }

    function show(a as String, b as String, c as Number, ms as Number) as Void {
        big = a;
        sub = b;
        color = c;
        until = Time.now().value() + 5;
        buzz(ms);
        WatchUi.requestUpdate();
    }

    function closeResult() as Void {
        if (until == 0) { return; }
        until = 0;
        if (run.remaining().size() == 0) {
            var at = run.d["at"] as Array;
            finish(at.size() > 0 ? at[at.size() - 1] : Time.now().value());
        }
        WatchUi.requestUpdate();
    }

    function finish(end as Number) as Void {
        timer.stop();
        Position.enableLocationEvents(Position.LOCATION_DISABLE, null);
        var who = Application.Storage.getValue("runner") as String?;
        var posting = who != null && !who.equals("");
        if (posting) { (net as Net).queue(run.result(who as String, end)); }
        Application.Storage.deleteValue("run");
        var v = new DoneView(run, end - (run.d["start"] as Number), posting);
        WatchUi.switchToView(v, new DoneDelegate(), WatchUi.SLIDE_UP);
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        if (until > 0) {
            fill(dc, color);
            line(dc, 0.40, big.length() > 3 ? Graphics.FONT_LARGE : Graphics.FONT_NUMBER_THAI_HOT, big, 0xffffff);
            line(dc, 0.68, Graphics.FONT_SMALL, sub, 0xffffff);
            return;
        }
        fill(dc, 0x000000);
        var c = run.course();
        var left = run.remaining();
        line(dc, 0.24, Graphics.FONT_NUMBER_MEDIUM, Core.clock(run.elapsed()), 0xffffff);
        if (c["ordered"] && left.size() > 0) {
            var note = (c["notes"] as Array)[left[0]] as String;
            line(dc, 0.46, Graphics.FONT_MEDIUM, "Control " + (left[0] + 1), 0xff55ff);
            line(dc, 0.60, Graphics.FONT_XTINY, fit(note, 26), 0xffffff);
        } else {
            line(dc, 0.50, Graphics.FONT_MEDIUM, left.size() + " left", 0xff55ff);
        }
        line(dc, 0.74, Graphics.FONT_XTINY, pressed != null ? "Checking, stand still" : "START to check", 0xaaaaaa);
        line(dc, 0.86, Graphics.FONT_XTINY, run.found() + " of " + run.target() + " found", 0xaaaaaa);
    }
}

class RunDelegate extends WatchUi.BehaviorDelegate {
    var view as RunView;

    function initialize(v as RunView) {
        BehaviorDelegate.initialize();
        view = v;
    }

    function onSelect() as Boolean {
        if (view.until > 0) { view.closeResult(); }
        else { view.check(); }
        return true;
    }

    function onBack() as Boolean { return menu(); }
    function onMenu() as Boolean { return menu(); }

    function menu() as Boolean {
        if (view.until > 0) { view.closeResult(); return true; }
        if (view.pressed != null) { return true; }
        var m = new WatchUi.Menu2({ :title => "Run" });
        m.addItem(new WatchUi.MenuItem("Keep going", null, :keep, {}));
        if (view.run.course()["ordered"] && view.run.remaining().size() > 1) {
            m.addItem(new WatchUi.MenuItem("Skip control", null, :skip, {}));
        }
        m.addItem(new WatchUi.MenuItem("Finish now", null, :finish, {}));
        m.addItem(new WatchUi.MenuItem("Discard run", null, :discard, {}));
        WatchUi.pushView(m, new RunMenuDelegate(view), WatchUi.SLIDE_UP);
        return true;
    }
}

class RunMenuDelegate extends WatchUi.Menu2InputDelegate {
    var view as RunView;

    function initialize(v as RunView) {
        Menu2InputDelegate.initialize();
        view = v;
    }

    function onSelect(item as WatchUi.MenuItem) as Void {
        var id = item.getId();
        WatchUi.popView(WatchUi.SLIDE_DOWN);
        if (id == :skip) {
            view.run.skip();
        } else if (id == :finish) {
            view.finish(Time.now().value());
        } else if (id == :discard) {
            Application.Storage.deleteValue("run");
            Position.enableLocationEvents(Position.LOCATION_DISABLE, null);
            WatchUi.switchToView(new HomeView(), new HomeDelegate(), WatchUi.SLIDE_RIGHT);
        }
    }
}

class DoneView extends WatchUi.View {
    var run as Run;
    var seconds as Number;
    var posting as Boolean;

    function initialize(r as Run, s as Number, p as Boolean) {
        View.initialize();
        run = r;
        seconds = s;
        posting = p;
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        fill(dc, 0x000000);
        line(dc, 0.20, Graphics.FONT_SMALL, "Finished", 0xff55ff);
        line(dc, 0.42, Graphics.FONT_NUMBER_MEDIUM, Core.clock(seconds), 0xffffff);
        line(dc, 0.62, Graphics.FONT_XTINY, run.found() + " of " + run.total() + " found, " + run.d["misses"] + " wrong", 0xffffff);
        var q = Application.Storage.getValue("pending") as Array?;
        var text = !posting ? "Link the watch to post" : (q != null && q.size() > 0 ? "Waiting for phone" : "Posted");
        line(dc, 0.76, Graphics.FONT_XTINY, text, 0xaaaaaa);
    }
}

class DoneDelegate extends WatchUi.BehaviorDelegate {
    function initialize() { BehaviorDelegate.initialize(); }

    function onSelect() as Boolean { return home(); }
    function onBack() as Boolean { return home(); }

    function home() as Boolean {
        WatchUi.switchToView(new HomeView(), new HomeDelegate(), WatchUi.SLIDE_RIGHT);
        return true;
    }
}
