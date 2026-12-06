package io.github.yeisenk.lux;

import android.content.Context;
import org.json.JSONObject;

/** Widget «Santo del día»: nombre, tipo de celebración y cuadro (leído del APK, sin red). */
public class SaintWidgetProvider extends DailyWidgetProvider {
    @Override int layoutId() { return R.layout.widget_santo; }
    @Override String prefsKey() { return "saint"; }
    @Override boolean hasImage() { return true; }
    @Override int skeletonBars() { return 2; }
    @Override float[] titleSp() { return new float[] { 19, 16 }; }

    @Override
    Model model(Context c) {
        Model m = new Model();
        m.label = c.getString(R.string.widget_saint_label);
        m.headerHref = "/calendario/";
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
            // La web aún no dejó el santo de hoy: esqueleto (el texto solo sirve a la vista previa de estilos).
            m.loading = true;
            m.title = c.getString(R.string.widget_saint_fallback_title);
            m.body = c.getString(R.string.widget_saint_fallback_body);
            m.href = "";
        }
        return m;
    }
}
