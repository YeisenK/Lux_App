package io.github.yeisenk.lux;

import android.content.Context;
import org.json.JSONObject;

/** Widget «Evangelio del día»: cita y comienzo del texto en la Biblia elegida; abre Hoy. */
public class GospelWidgetProvider extends DailyWidgetProvider {
    @Override int layoutId() { return R.layout.widget_evangelio; }
    @Override String prefsKey() { return "gospel"; }
    @Override float[] bodySp() { return new float[] { 15, 14 }; }

    @Override
    Model model(Context c) {
        Model m = new Model();
        m.label = c.getString(R.string.widget_gospel_label);
        m.bodyMain = true;
        m.href = "/hoy/";
        JSONObject o = saved(c);
        if (o != null && !o.optString("text").isEmpty()) {
            String v = o.optString("version");
            m.title = o.optString("ref") + (v.isEmpty() ? "" : " · " + v);
            m.body = o.optString("text");
            String h = o.optString("href");
            if (!h.isEmpty()) m.href = h;
        } else {
            m.loading = true;
            m.title = c.getString(R.string.widget_gospel_fallback_title);
            m.body = c.getString(R.string.widget_gospel_fallback_body);
        }
        return m;
    }

    @Override
    String[] preview(Context c) {
        Model m = model(c);
        return new String[] { m.body, m.title };
    }
}
