package io.github.yeisenk.lux;

import android.content.Context;
import java.util.Calendar;
import org.json.JSONObject;

/**
 * Widget «Rosario de hoy»: misterios del día y botón «Rezar» (abre /rosario/). Si la web aún no dejó
 * datos, los misterios se calculan aquí con la distribución tradicional y el día de oración (4:00).
 */
public class RosaryWidgetProvider extends DailyWidgetProvider {
    @Override int layoutId() { return R.layout.widget_rosario; }
    @Override String prefsKey() { return "rosary"; }
    @Override boolean hasAction() { return true; }

    @Override
    Model model(Context c) {
        Model m = new Model();
        m.label = c.getString(R.string.widget_rosary_label);
        m.action = c.getString(R.string.widget_rosary_action);
        m.href = "/rosario/";
        m.headerHref = "/rosario/";
        JSONObject o = saved(c);
        if (o != null && !o.optString("title").isEmpty()) {
            m.title = o.optString("title");
            m.body = o.optString("body");
        } else {
            Calendar cal = Calendar.getInstance();
            cal.add(Calendar.HOUR_OF_DAY, -PRAYER_DAY_START_HOUR);
            // Calendar.DAY_OF_WEEK: 1 = domingo … 7 = sábado
            int[] names = {
                R.string.widget_rosary_glorious, R.string.widget_rosary_joyful, R.string.widget_rosary_sorrowful,
                R.string.widget_rosary_glorious, R.string.widget_rosary_luminous, R.string.widget_rosary_sorrowful,
                R.string.widget_rosary_joyful,
            };
            m.title = c.getString(names[cal.get(Calendar.DAY_OF_WEEK) - 1]);
            m.body = c.getString(R.string.widget_rosary_body);
        }
        return m;
    }
}
