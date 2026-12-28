import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

var net as Net?;

class KontourApp extends Application.AppBase {
    function initialize() { AppBase.initialize(); }

    function getInitialView() {
        net = new Net();
        var run = Run.load();
        if (run != null) {
            var v = new RunView(run);
            return [v, new RunDelegate(v)];
        }
        (net as Net).sync();
        return [new HomeView(), new HomeDelegate()];
    }
}
