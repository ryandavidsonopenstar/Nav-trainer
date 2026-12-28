import Toybox.Graphics;
import Toybox.Lang;

// centred text at a fraction of the screen height, so one layout fits every Fenix size
function line(dc as Dc, at as Float, font as FontType, text as String, color as Number) as Void {
    dc.setColor(color, Graphics.COLOR_TRANSPARENT);
    dc.drawText(dc.getWidth() / 2, (dc.getHeight() * at).toNumber(), font, text, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
}

function fill(dc as Dc, color as Number) as Void {
    dc.setColor(color, color);
    dc.clear();
}

function fit(text as String, max as Number) as String {
    return text.length() > max ? text.substring(0, max - 2) + ".." : text;
}
