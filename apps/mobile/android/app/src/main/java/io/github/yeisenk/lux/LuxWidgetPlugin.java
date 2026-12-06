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

/** Puente web → widgets: la app guarda los datos del día (versículo, santo, Evangelio, Rosario) y repinta los widgets. */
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

    /** Santo del día: nombre vacío = hoy no hay santo en el calendario elegido. */
    @PluginMethod
    public void setSaint(PluginCall call) {
        String date = call.getString("date");
        if (date == null) {
            call.reject("Falta date");
            return;
        }
        try {
            JSONObject o = new JSONObject();
            o.put("date", date);
            o.put("name", str(call, "name"));
            o.put("rank", str(call, "rank"));
            String image = str(call, "image");
            o.put("image", image.matches("/art/[a-z0-9._-]+\\.webp") ? image : "");
            o.put("href", path(call.getString("href", "")));
            save(call, "saint", o);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /** Evangelio del día: cita y comienzo del texto. */
    @PluginMethod
    public void setGospel(PluginCall call) {
        String date = call.getString("date");
        String text = call.getString("text");
        String ref = call.getString("ref");
        if (date == null || text == null || ref == null || text.trim().isEmpty()) {
            call.reject("Faltan date, ref o text");
            return;
        }
        try {
            JSONObject o = new JSONObject();
            o.put("date", date);
            o.put("ref", ref);
            o.put("text", text.trim());
            o.put("version", str(call, "version"));
            o.put("href", path(call.getString("href", "")));
            save(call, "gospel", o);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /** Rosario de hoy: conjunto de misterios del día de oración. */
    @PluginMethod
    public void setRosary(PluginCall call) {
        String date = call.getString("date");
        String title = call.getString("title");
        if (date == null || title == null || title.trim().isEmpty()) {
            call.reject("Faltan date o title");
            return;
        }
        try {
            JSONObject o = new JSONObject();
            o.put("date", date);
            o.put("set", str(call, "set"));
            o.put("title", title.trim());
            o.put("body", str(call, "body"));
            o.put("href", path(call.getString("href", "")));
            save(call, "rosary", o);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    private void save(PluginCall call, String key, JSONObject o) {
        Context ctx = getContext();
        ctx.getSharedPreferences(VerseWidgetProvider.PREFS, Context.MODE_PRIVATE).edit().putString(key, o.toString()).apply();
        DailyWidgetProvider.refreshAll(ctx);
        call.resolve(new JSObject());
    }

    private static String str(PluginCall call, String name) {
        String v = call.getString(name, "");
        return v == null ? "" : v.trim();
    }

    /** Solo rutas internas conocidas (las mismas que acepta lib/native/widget.ts). */
    private static String path(String href) {
        return href != null && href.matches("/(leer/\\?|santo/\\?id=|hoy/?$|rosario/?$|calendario/?$).*") ? href : "";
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
        int[] verse = AppWidgetManager.getInstance(ctx).getAppWidgetIds(new ComponentName(ctx, VerseWidgetProvider.class));
        int[] daily = DailyWidgetProvider.allIds(ctx);
        int[] ids = new int[verse.length + daily.length];
        System.arraycopy(verse, 0, ids, 0, verse.length);
        System.arraycopy(daily, 0, ids, verse.length, daily.length);
        WidgetStyle.setDefault(ctx, style, ids);
        VerseWidgetProvider.refreshAll(ctx);
        DailyWidgetProvider.refreshAll(ctx);
        JSObject r = new JSObject();
        r.put("widgets", ids.length);
        call.resolve(r);
    }
}
