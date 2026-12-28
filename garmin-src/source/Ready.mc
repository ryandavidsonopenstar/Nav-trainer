// Find GPS before the clock starts.
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Position;
import Toybox.WatchUi;

class ReadyView extends WatchUi.View {
    var course as Dictionary;
    var good as Boolean = false;

    function initialize(c as Dictionary) {
        View.initialize();
        course = c;
    }

    function onShow() as Void {
        Position.enableLocationEvents(Position.LOCATION_CONTINUOUS, method(:onPosition));
    }

    function onPosition(info as Position.Info) as Void {
        good = info.accuracy >= Position.QUALITY_USABLE;
        WatchUi.requestUpdate();
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        fill(dc, 0x000000);
        line(dc, 0.28, Graphics.FONT_SMALL, fit(course["name"] as String, 20), 0xffffff);
        line(dc, 0.44, Graphics.FONT_XTINY, (course["lat"] as Array).size() + " controls", 0xaaaaaa);
        line(dc, 0.62, Graphics.FONT_SMALL, good ? "GPS ready" : "Finding GPS", good ? 0x55ff55 : 0xffaa00);
        line(dc, 0.80, Graphics.FONT_XTINY, "START to go", 0xaaaaaa);
    }
}

class ReadyDelegate extends WatchUi.BehaviorDelegate {
    var view as ReadyView;

    function initialize(v as ReadyView) {
        BehaviorDelegate.initialize();
        view = v;
    }

    function onSelect() as Boolean {
        var v = new RunView(Run.start(view.course));
        WatchUi.switchToView(v, new RunDelegate(v), WatchUi.SLIDE_LEFT);
        return true;
    }

    function onBack() as Boolean {
        Position.enableLocationEvents(Position.LOCATION_DISABLE, null);
        WatchUi.switchToView(new HomeView(), new HomeDelegate(), WatchUi.SLIDE_RIGHT);
        return true;
    }
}
