package io.github.yeisenk.lux;

import android.content.Context;
import org.json.JSONObject;

/** Widget «Santo del día»: nombre, tipo de celebración y cuadro (leído del APK, sin red). */
public class SaintWidgetProvider extends DailyWidgetProvider {
    @Override int layoutId() { return R.layout.widget_santo; }
    @Override String prefsKey() { return "saint"; }

    @Override
    Model model(Context c) {
        Model m = new Model();
        m.label = c.getString(R.string.widget_saint_label);
        JSONObject o = saved(c);
        if (o != null && !o.optString("name").isEmpty()) {
            m.title = o.optString("name");
            m.body = o.optString("rank");
            m.image = o.optString("image");
            m.href = o.optString("href");
        } else if (o != null) {
            m.title = c.getString(R.string.widget_saint_none);
            m.body = c.getString(R.string.widget_saint_none_body);
            m.href = "/calendario/";
        } else {
            m.title = c.getString(R.string.widget_saint_fallback_title);
            m.body = c.getString(R.string.widget_saint_fallback_body);
            m.href = "/calendario/";
        }
        return m;
    }
}
