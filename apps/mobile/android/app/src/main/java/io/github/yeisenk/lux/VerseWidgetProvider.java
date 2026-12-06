package io.github.yeisenk.lux;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;
import org.json.JSONObject;

/**
 * Widget «Versículo del día». Muestra el versículo que la app dejó para hoy (plugin LuxWidget) o,
 * si la app no se ha abierto hoy, el del ciclo incluido en res/raw/versiculos_dia.json (Biblia BLL).
 * Estilo por widget (WidgetStyle, elegido en WidgetConfigActivity o en Ajustes de la app).
 * Se actualiza a medianoche (alarma inexacta, sin permisos especiales) y cada 3 h como respaldo.
 */
public class VerseWidgetProvider extends AppWidgetProvider {

    static final String PREFS = "lux_widget";
    static final String KEY_TODAY = "today";
    private static final String ACTION_MIDNIGHT = "io.github.yeisenk.lux.WIDGET_MIDNIGHT";

    private static JSONObject bundledDays;

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        render(context, manager, ids);
        scheduleMidnight(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String a = intent.getAction();
        if (ACTION_MIDNIGHT.equals(a)
                || Intent.ACTION_TIME_CHANGED.equals(a)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(a)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) {
            refreshAll(context);
        }
    }

    @Override
    public void onDeleted(Context context, int[] ids) {
        for (int id : ids) WidgetStyle.forget(context, id);
    }

    @Override
    public void onDisabled(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(midnightIntent(context));
    }

    /** Vuelve a pintar todos los widgets colocados (lo llama también el plugin). */
    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, VerseWidgetProvider.class));
        if (ids.length == 0) return;
        render(context, manager, ids);
        scheduleMidnight(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle newOptions) {
        render(context, manager, new int[] { id });
    }

    private static void render(Context context, AppWidgetManager manager, int[] ids) {
        String[] verse = verseForToday(context);
        for (int id : ids) {
            manager.updateAppWidget(id, build(context, WidgetUi.size(context, manager, id), WidgetStyle.forWidget(context, id), verse));
        }
    }

    /** Vistas del widget para un tamaño, estilo y versículo dados ({texto, referencia, etiqueta, ruta}). */
    static RemoteViews build(Context context, WidgetUi.Size sz, WidgetStyle st, String[] verse) {
        PendingIntent open = WidgetUi.link(context, 0, verse[3]);
        PendingIntent head = WidgetUi.link(context, 10, "/hoy/");
        RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.widget_versiculo);
        WidgetUi.paintChrome(rv, st, false, sz.compact(), new int[] { R.id.widget_sk1, R.id.widget_sk2, R.id.widget_sk3, R.id.widget_sk4 });
        rv.setTextColor(R.id.widget_text, st.text);
        rv.setTextColor(R.id.widget_ref, st.muted);
        rv.setTextViewText(R.id.widget_text, verse[0]);
        rv.setTextViewText(R.id.widget_ref, verse[1]);
        rv.setTextViewText(R.id.widget_label, verse[2]);
        // El texto se agranda hasta donde cabe entero en el hueco del widget.
        int[] fit = WidgetUi.verseFit(verse[0].length(), sz);
        rv.setViewVisibility(R.id.widget_ref, sz.h < 90 ? View.GONE : View.VISIBLE);
        rv.setTextViewTextSize(R.id.widget_text, TypedValue.COMPLEX_UNIT_SP, fit[1]);
        rv.setInt(R.id.widget_text, "setMaxLines", fit[0]);
        rv.setContentDescription(R.id.widget_header, verse[2]);
        rv.setOnClickPendingIntent(R.id.widget_header, head);
        rv.setContentDescription(R.id.widget_root, verse[2] + ". " + verse[0] + " " + verse[1]);
        rv.setOnClickPendingIntent(R.id.widget_root, open);
        return rv;
    }

    /** {texto, referencia, etiqueta, ruta del lector} del día. */
    static String[] verseForToday(Context context) {
        Calendar now = Calendar.getInstance();
        String iso = new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(now.getTime());
        String label = context.getString(R.string.widget_verse_label);
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String saved = prefs.getString(KEY_TODAY, null);
            if (saved != null) {
                JSONObject o = new JSONObject(saved);
                if (iso.equals(o.optString("date")) && !o.optString("text").isEmpty()) {
                    String l = o.optString("label", "");
                    return new String[] { o.getString("text"), refWithVersion(o.optString("ref"), o.optString("version")), l.isEmpty() ? label : l, o.optString("href", "") };
                }
            }
        } catch (Exception ignored) {
            // datos guardados ilegibles: se usa el ciclo incluido
        }
        try {
            JSONObject root = bundled(context);
            JSONObject d = root.getJSONObject("days").optJSONObject(iso.substring(5));
            if (d != null) return new String[] { d.getString("text"), refWithVersion(d.getString("ref"), root.optString("version")), label, d.optString("href", "") };
        } catch (Exception ignored) {
            // sin datos incluidos: versículo de respaldo
        }
        return new String[] {
            context.getString(R.string.widget_verse_fallback_text),
            context.getString(R.string.widget_verse_fallback_ref),
            label,
            "/leer/?v=BLL&b=John&c=8&vs=12",
        };
    }

    private static String refWithVersion(String ref, String version) {
        return version == null || version.isEmpty() ? ref : ref + " · " + version;
    }

    private static synchronized JSONObject bundled(Context context) throws Exception {
        if (bundledDays == null) {
            try (InputStream in = context.getResources().openRawResource(R.raw.versiculos_dia)) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[16384];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                bundledDays = new JSONObject(out.toString(StandardCharsets.UTF_8.name()));
            }
        }
        return bundledDays;
    }

    private static PendingIntent midnightIntent(Context context) {
        Intent i = new Intent(context, VerseWidgetProvider.class).setAction(ACTION_MIDNIGHT);
        return PendingIntent.getBroadcast(context, 1, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Alarma inexacta poco después de medianoche (no necesita SCHEDULE_EXACT_ALARM). */
    private static void scheduleMidnight(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Calendar c = Calendar.getInstance();
        c.add(Calendar.DAY_OF_YEAR, 1);
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 1);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        am.set(AlarmManager.RTC, c.getTimeInMillis(), midnightIntent(context));
    }
}
