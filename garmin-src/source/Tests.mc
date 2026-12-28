// Run in Garmin's simulator by build.sh. None of this goes into the watch builds.
import Toybox.Application;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Test;
import Toybox.WatchUi;

(:test)
const PAYLOAD = "Belmont+Trig|1|25|-2gh8c.ael1y_ci.0_0.go|Track+bend^Stream+junction%2C+east+side^M%C4%81kara+fence+corner|-ge.-ka";

(:test)
function decodesLikeTheWebApp(log as Test.Logger) as Boolean {
    var c = Core.decode(PAYLOAD) as Dictionary;
    log.debug(c.toString());
    Test.assertEqualMessage(c["name"], "Belmont Trig", "name");
    Test.assertEqualMessage((c["notes"] as Array)[2], "Mākara fence corner", "macron");
    Test.assertEqualMessage((c["lat"] as Array).size(), 3, "controls");
    Test.assertEqualMessage(c["key"], "1c2c8ee5301e0e101f8e7d590063", "leaderboard key with start");
    var d = Core.decode("Belmont+Trig|1|25|-2gh8c.ael1y_ci.0_0.go|Track+bend^Stream+junction%2C+east+side^M%C4%81kara+fence+corner|") as Dictionary;
    Test.assertEqualMessage(d["key"], "199c51e85f8fff1ef9e386d2d16b", "leaderboard key without start");
    return true;
}

(:test)
function scoresARun(log as Test.Logger) as Boolean {
    var run = Run.start(Core.decode(PAYLOAD) as Dictionary);
    var now = run.d["start"] as Number;
    Test.assertEqualMessage(run.judge(-41.2850d, 174.7663d, 8, now)[0], -1, "far away");
    Test.assertEqualMessage(run.judge(-41.28062d, 174.7663d, 60, now)[0], 0, "weak fix");
    Test.assertEqualMessage(run.judge(-41.28062d, 174.7663d, 8, now + 60)[0], 1, "there");
    Test.assertEqualMessage(run.found(), 1, "found");
    Test.assertEqualMessage((Run.load() as Run).found(), 1, "saved");
    run.skip();
    Test.assertEqualMessage(run.target(), 2, "skipped");
    Test.assertEqualMessage(run.judge(-41.2761d, 174.7723d, 8, now + 120)[0], 1, "last");
    Test.assertEqualMessage(run.remaining().size(), 0, "none left");
    var r = run.result("Ryan", now + 120);
    Test.assertEqualMessage(r["time_ms"], 120000, "time");
    Test.assertEqualMessage(r["misses"], 1, "misses");
    Application.Storage.clearValues();
    return true;
}

(:test)
function screensDraw(log as Test.Logger) as Boolean {
    Application.Storage.clearValues();
    net = new Net();
    var opts = { :width => 260, :height => 260 };
    // Fenix 6 predates createBufferedBitmap
    var bmp = Graphics has :createBufferedBitmap ? (Graphics.createBufferedBitmap(opts).get() as Graphics.BufferedBitmap) : new Graphics.BufferedBitmap(opts);
    var dc = bmp.getDc();
    new HomeView().onUpdate(dc);
    (net as Net).onSync(200, { "code" => "k7m2pa", "linked" => false, "runner" => "", "courses" => [] });
    new HomeView().onUpdate(dc);
    (net as Net).onSync(200, { "code" => "k7m2pa", "linked" => true, "runner" => "Ryan", "courses" => [PAYLOAD, "rubbish"] });
    Test.assertEqualMessage((Application.Storage.getValue("courses") as Array).size(), 1, "bad course ignored");
    new HomeView().onUpdate(dc);
    (net as Net).onSync(-104, null);
    new HomeView().onUpdate(dc);
    var course = (Application.Storage.getValue("courses") as Array)[0] as Dictionary;
    new ReadyView(course).onUpdate(dc);
    var v = new RunView(Run.start(course));
    v.onUpdate(dc);
    v.check();
    v.onUpdate(dc);
    v.verdict(null);
    v.onUpdate(dc);
    v.closeResult();
    var t = v.run.d["start"] as Number;
    v.pressed = t;
    v.verdict([[-41.28062d, 174.7663d, t + 1, 4], [-41.28062d, 174.7663d, t + 2, 4], [-41.28062d, 174.7663d, t + 3, 4]]);
    Test.assertEqualMessage(v.big, "1", "result screen");
    v.onUpdate(dc);
    new DoneView(v.run, 75, true).onUpdate(dc);
    Application.Storage.clearValues();
    return true;
}
