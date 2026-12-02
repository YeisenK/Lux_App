package io.github.yeisenk.lux;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

/** Puente web → widget: la app guarda el versículo que muestra «Hoy» y repinta el widget. */
@CapacitorPlugin(name = "LuxWidget")
public class LuxWidgetPlugin extends Plugin {

    @PluginMethod
    public void setToday(PluginCall call) {
        String date = call.getString("date");
        String text = call.getString("text");
        String ref = call.getString("ref");
        if (date == null || text == null || ref == null || text.trim().isEmpty()) {
            call.reject("Faltan date, text o ref");
            return;
        }
        try {
            JSONObject o = new JSONObject();
            o.put("date", date);
            o.put("text", text.trim());
            o.put("ref", ref);
            o.put("version", call.getString("version", ""));
            o.put("label", call.getString("label", ""));
            String href = call.getString("href", "");
            o.put("href", href != null && href.startsWith("/leer/?") ? href : "");
            Context ctx = getContext();
            ctx.getSharedPreferences(VerseWidgetProvider.PREFS, Context.MODE_PRIVATE)
                .edit()
                .putString(VerseWidgetProvider.KEY_TODAY, o.toString())
                .apply();
            VerseWidgetProvider.refreshAll(ctx);
            call.resolve(new JSObject());
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /** Estilo de todos los widgets, elegido en Ajustes de la app. */
    @PluginMethod
    public void setStyle(PluginCall call) {
        String style = call.getString("style", "");
        if (WidgetStyle.byId(style) == null) {
            call.reject("Estilo desconocido");
            return;
        }
        Context ctx = getContext();
        int[] ids = AppWidgetManager.getInstance(ctx).getAppWidgetIds(new ComponentName(ctx, VerseWidgetProvider.class));
        WidgetStyle.setDefault(ctx, style, ids);
        VerseWidgetProvider.refreshAll(ctx);
        JSObject r = new JSObject();
        r.put("widgets", ids.length);
        call.resolve(r);
    }
}
