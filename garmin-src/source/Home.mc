import Toybox.Application;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

class HomeView extends WatchUi.View {
    function initialize() { View.initialize(); }

    function onUpdate(dc as Graphics.Dc) as Void {
        fill(dc, 0x000000);
        var code = Application.Storage.getValue("code") as String?;
        var courses = Application.Storage.getValue("courses") as Array?;
        var linked = Application.Storage.getValue("linked") == true;
        var count = courses == null ? 0 : courses.size();
        line(dc, 0.15, Graphics.FONT_SMALL, "Kontour", 0xff55ff);
        if (count > 0) {
            line(dc, 0.45, Graphics.FONT_MEDIUM, count + (count == 1 ? " course" : " courses"), 0xffffff);
            line(dc, 0.62, Graphics.FONT_XTINY, "START to choose", 0xaaaaaa);
        } else if (code != null && !linked) {
            line(dc, 0.32, Graphics.FONT_XTINY, "Your watch code", 0xaaaaaa);
            line(dc, 0.48, Graphics.FONT_LARGE, (code.substring(0, 3) + " " + code.substring(3, 6)).toUpper(), 0xffffff);
            line(dc, 0.64, Graphics.FONT_XTINY, "Enter it in Kontour", 0xaaaaaa);
            line(dc, 0.73, Graphics.FONT_XTINY, "then press START", 0xaaaaaa);
        } else {
            line(dc, 0.48, Graphics.FONT_SMALL, linked ? "No courses yet" : "No code yet", 0xffffff);
            line(dc, 0.63, Graphics.FONT_XTINY, "START to refresh", 0xaaaaaa);
        }
        line(dc, 0.85, Graphics.FONT_XTINY, (net as Net).note, 0xffaa00);
    }
}

class HomeDelegate extends WatchUi.BehaviorDelegate {
    function initialize() { BehaviorDelegate.initialize(); }

    function onSelect() as Boolean {
        var courses = Application.Storage.getValue("courses") as Array?;
        if (courses == null || courses.size() == 0) {
            (net as Net).sync();
            WatchUi.requestUpdate();
            return true;
        }
        var menu = new WatchUi.Menu2({ :title => "Courses" });
        for (var i = 0; i < courses.size(); i++) {
            var c = courses[i] as Dictionary;
            menu.addItem(new WatchUi.MenuItem(c["name"] as String, (c["lat"] as Array).size() + " controls", i, {}));
        }
        menu.addItem(new WatchUi.MenuItem("Refresh", null, -1, {}));
        WatchUi.pushView(menu, new CourseDelegate(), WatchUi.SLIDE_LEFT);
        return true;
    }
}

class CourseDelegate extends WatchUi.Menu2InputDelegate {
    function initialize() { Menu2InputDelegate.initialize(); }

    function onSelect(item as WatchUi.MenuItem) as Void {
        var i = item.getId() as Number;
        if (i < 0) {
            (net as Net).sync();
            WatchUi.popView(WatchUi.SLIDE_RIGHT);
            return;
        }
        var courses = Application.Storage.getValue("courses") as Array;
        var v = new ReadyView(courses[i] as Dictionary);
        WatchUi.switchToView(v, new ReadyDelegate(v), WatchUi.SLIDE_LEFT);
    }
}
