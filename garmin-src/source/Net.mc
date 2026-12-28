// Talks to Kontour through the Garmin Connect app on the phone.
import Toybox.Application;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.WatchUi;

class Net {
    const URL = "https://haiwzatofhubcqxarlwi.supabase.co/rest/v1/";
    const KEY = "sb_publishable_MBb_8H0QvRgzIf_5NZ7dGg_yfJcpy8x";
    var note as String = "";
    var busy as Boolean = false;
    var sending as String = "";

    function send(path as String, body as Dictionary, type, done as Method) as Void {
        Communications.makeWebRequest(URL + path, body, {
            :method => Communications.HTTP_REQUEST_METHOD_POST,
            :headers => { "apikey" => KEY, "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON, "Prefer" => "return=minimal" },
            :responseType => type
        }, done);
    }

    function sync() as Void {
        if (busy) { return; }
        busy = true;
        note = "Checking your phone";
        var code = Application.Storage.getValue("code");
        send("rpc/garmin_sync", { "c" => code == null ? "" : code }, Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON, method(:onSync));
    }

    function onSync(status as Number, data as Dictionary or String or Null) as Void {
        busy = false;
        if (status == 200 && data instanceof Dictionary) {
            var courses = [];
            var list = data["courses"] as Array;
            for (var i = 0; i < list.size() && courses.size() < 12; i++) {
                var c = Core.decode(list[i] as String);
                if (c != null) { courses.add(c); }
            }
            Application.Storage.setValue("code", data["code"]);
            Application.Storage.setValue("linked", data["linked"]);
            Application.Storage.setValue("runner", data["runner"]);
            Application.Storage.setValue("courses", courses);
            note = "";
            flush();
        } else {
            // negative numbers are Garmin's own errors, mostly the phone being out of reach
            note = status == -104 ? "Phone not connected" : "Could not sync (" + status + ")";
        }
        WatchUi.requestUpdate();
    }

    function queue(result as Dictionary) as Void {
        var q = Application.Storage.getValue("pending");
        var list = q == null ? [] : q as Array;
        list.add(result);
        if (list.size() > 20) { list = list.slice(list.size() - 20, null); }
        Application.Storage.setValue("pending", list);
        flush();
    }

    function flush() as Void {
        var q = Application.Storage.getValue("pending") as Array?;
        if (q == null || q.size() == 0 || !sending.equals("")) { return; }
        var r = q[0] as Dictionary;
        sending = r["run_id"] as String;
        send("results", r, Communications.HTTP_RESPONSE_CONTENT_TYPE_TEXT_PLAIN, method(:onPosted));
    }

    function onPosted(status as Number, data as Dictionary or String or Null) as Void {
        var id = sending;
        sending = "";
        // 201 stored, 409 already there, other 4xx refused for good. Anything else waits.
        if ((status >= 200 && status < 300) || (status >= 400 && status < 500 && status != 408 && status != 429)) {
            var q = Application.Storage.getValue("pending") as Array;
            var keep = [];
            for (var i = 0; i < q.size(); i++) {
                if (!((q[i] as Dictionary)["run_id"] as String).equals(id)) { keep.add(q[i]); }
            }
            Application.Storage.setValue("pending", keep);
            flush();
        }
        WatchUi.requestUpdate();
    }
}
