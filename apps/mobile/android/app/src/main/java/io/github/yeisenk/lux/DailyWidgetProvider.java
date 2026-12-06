package io.github.yeisenk.lux;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;
import org.json.JSONObject;

/**
 * Base de los widgets «Santo del día», «Evangelio del día» y «Rosario de hoy». La web (plugin LuxWidget)
 * calcula los datos y los guarda en SharedPreferences; el widget solo los pinta, con el mismo estilo
 * (WidgetStyle) que el de versículo. Se repintan al abrir la app y cada día a las 4:00 (día de oración).
 */
abstract class DailyWidgetProvider extends AppWidgetProvider {

    static final String ACTION_DAILY = "io.github.yeisenk.lux.WIDGET_DAILY";
    static final int PRAYER_DAY_START_HOUR = 4;

    /** Lo que pinta un widget. */
    static final class Model {
        String label = "";
        String title = "";
        String body = "";
        /** Texto del botón (solo Rosario). */
        String action = "";
        /** Ruta de la web que abre al tocarlo (vacía: solo abre la app). */
        String href = "";
        /** Ruta pública de la imagen dentro de los assets del APK (p. ej. /art/saint-x.webp). */
        String image = "";
        /** El cuerpo es lo principal (Evangelio): se pinta con el color de texto y el título atenuado. */
        boolean bodyMain = false;
        /** La web aún no dejó los datos de hoy: se pinta el «esqueleto» (barras grises) en vez de texto. */
        boolean loading = false;
        /** Ruta que abre al tocar la cabecera (etiqueta). */
        String headerHref = "/hoy/";
    }

    abstract int layoutId();

    /** Clave en SharedPreferences con los datos que deja la web. */
    abstract String prefsKey();

    abstract Model model(Context context);

    /** {texto principal, texto secundario} para la vista previa de estilos. */
    String[] preview(Context context) {
        Model m = model(context);
        return new String[] { m.title, m.body };
    }

    // ── Ciclo de vida ───────────────────────────────────────────────────────

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        render(context, manager, ids);
        scheduleDaily(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String a = intent.getAction();
        if (ACTION_DAILY.equals(a)
                || Intent.ACTION_TIME_CHANGED.equals(a)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(a)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) {
            refresh(context);
        }
    }

    @Override
    public void onDeleted(Context context, int[] ids) {
        for (int id : ids) WidgetStyle.forget(context, id);
    }

    @Override
    public void onDisabled(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(dailyIntent(context));
    }

    /** Repinta los widgets de este tipo. */
    void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, getClass()));
        if (ids.length == 0) return;
        render(context, manager, ids);
        scheduleDaily(context);
    }

    static DailyWidgetProvider[] all() {
        return new DailyWidgetProvider[] { new SaintWidgetProvider(), new GospelWidgetProvider(), new RosaryWidgetProvider() };
    }

    /** Repinta los tres widgets (lo llama el plugin al recibir datos nuevos). */
    static void refreshAll(Context context) {
        for (DailyWidgetProvider p : all()) p.refresh(context);
    }

    /** Ids de todos los widgets colocados de los tres tipos. */
    static int[] allIds(Context context) {
        AppWidgetManager m = AppWidgetManager.getInstance(context);
        int[] out = new int[0];
        for (DailyWidgetProvider p : all()) {
            int[] ids = m.getAppWidgetIds(new ComponentName(context, p.getClass()));
            int[] merged = new int[out.length + ids.length];
            System.arraycopy(out, 0, merged, 0, out.length);
            System.arraycopy(ids, 0, merged, out.length, ids.length);
            out = merged;
        }
        return out;
    }

    /** Proveedor que corresponde al nombre de clase de un AppWidgetProviderInfo, o null. */
    static DailyWidgetProvider forClassName(String name) {
        for (DailyWidgetProvider p : all()) if (p.getClass().getName().equals(name)) return p;
        return null;
    }

    // ── Pintado ─────────────────────────────────────────────────────────────

    /** Tamaño de letra (sp) del título y del cuerpo en este widget; {normal, compacto}. */
    float[] titleSp() { return new float[] { 18, 16 }; }
    float[] bodySp() { return new float[] { 13, 12 }; }
    /** El layout trae el cuadro a la derecha (Santo). */
    boolean hasImage() { return false; }
    /** Hay botón en píldora (Rosario). */
    boolean hasAction() { return false; }
    /** Barras del esqueleto que trae el layout. */
    int skeletonBars() { return 4; }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle newOptions) {
        render(context, manager, new int[] { id });
    }

    private void render(Context context, AppWidgetManager manager, int[] ids) {
        Model m = model(context);
        for (int id : ids) {
            manager.updateAppWidget(id, build(context, WidgetUi.size(context, manager, id), WidgetStyle.forWidget(context, id), m));
        }
    }

    /** Vistas del widget para un tamaño, estilo y datos dados (aparte de render para poder revisarlas sin colocar el widget). */
    RemoteViews build(Context context, WidgetUi.Size sz, WidgetStyle st, Model m) {
        PendingIntent open = WidgetUi.link(context, 0, m.href);
        PendingIntent head = WidgetUi.link(context, 10, m.headerHref);
        RemoteViews rv = new RemoteViews(context.getPackageName(), layoutId());
        boolean compact = sz.compact();
        WidgetUi.paintChrome(rv, st, m.loading, compact, java.util.Arrays.copyOf(new int[] { R.id.widget_sk1, R.id.widget_sk2, R.id.widget_sk3, R.id.widget_sk4 }, skeletonBars()));

        rv.setTextViewText(R.id.widget_label, m.label);
        rv.setTextColor(R.id.widget_title, m.bodyMain ? st.muted : st.text);
        rv.setTextColor(R.id.widget_body, m.bodyMain ? st.text : st.muted);
        rv.setTextViewText(R.id.widget_title, m.title);
        rv.setTextViewText(R.id.widget_body, m.body);

        // Tamaños y líneas según el hueco real.
        float tsp = titleSp()[compact ? 1 : 0];
        float bsp = bodySp()[compact ? 1 : 0];
        int titleLines = m.bodyMain ? 1 : (compact || !sz.tall() ? 2 : 3);
        if (!m.bodyMain) rv.setTextViewTextSize(R.id.widget_title, TypedValue.COMPLEX_UNIT_SP, tsp);
        rv.setTextViewTextSize(R.id.widget_body, TypedValue.COMPLEX_UNIT_SP, bsp);
        rv.setInt(R.id.widget_title, "setMaxLines", titleLines);
        boolean action = hasAction() && !m.action.isEmpty() && !m.loading;
        float avail = sz.h - WidgetUi.CHROME_DP - 10 - (m.bodyMain ? 12 * 1.3f : titleLines * tsp * 1.25f);
        if (action && avail - 40 >= bsp * 3 * 1.3f) avail -= 40;
        else action = false;
        rv.setInt(R.id.widget_body, "setMaxLines", WidgetUi.lines(avail, bsp, 1.3f, sz, 12));

        // Imagen del santo (solo si hay sitio: no en widgets estrechos).
        Bitmap bmp = null;
        boolean showImage = hasImage() && !m.loading && !compact && !m.image.isEmpty();
        if (showImage) {
            int imgW = Math.min(150, Math.max(90, Math.round(sz.w * 0.4f)));
            bmp = WidgetUi.saintImage(context, m.image, imgW, sz.h);
            showImage = bmp != null;
        }
        if (hasImage()) {
            if (showImage) {
                rv.setImageViewBitmap(R.id.widget_image, bmp);
                rv.setOnClickPendingIntent(R.id.widget_image, open);
            }
            rv.setViewVisibility(R.id.widget_image, showImage ? View.VISIBLE : View.GONE);
            rv.setViewPadding(R.id.widget_column, WidgetUi.px(context, 16), WidgetUi.px(context, 14),
                WidgetUi.px(context, showImage ? 4 : 16), WidgetUi.px(context, 14));
        }

        if (hasAction()) {
            rv.setViewVisibility(R.id.widget_action_box, action ? View.VISIBLE : View.GONE);
            if (action) {
                rv.setTextViewText(R.id.widget_action, m.action);
                rv.setTextColor(R.id.widget_action, st.accent);
                rv.setInt(R.id.widget_action_bg, "setColorFilter", st.pill());
                rv.setContentDescription(R.id.widget_action_box, m.action + ": " + m.title);
                rv.setOnClickPendingIntent(R.id.widget_action_box, open);
            }
        }

        rv.setContentDescription(R.id.widget_header, m.label);
        rv.setOnClickPendingIntent(R.id.widget_header, head);
        rv.setContentDescription(R.id.widget_root, m.loading
            ? m.label + ". Abre Lux para cargar el contenido de hoy."
            : m.label + ". " + m.title + ". " + m.body.replace('\n', ' '));
        rv.setOnClickPendingIntent(R.id.widget_root, open);
        return rv;
    }

    // ── Datos ───────────────────────────────────────────────────────────────

    /**
     * Datos guardados por la web si son de hoy (fecha civil) o del día de oración en curso
     * (hasta las 4:00 sigue valiendo el del día anterior); si no, null.
     */
    JSONObject saved(Context context) {
        try {
            String saved = context.getSharedPreferences(VerseWidgetProvider.PREFS, Context.MODE_PRIVATE).getString(prefsKey(), null);
            if (saved == null) return null;
            JSONObject o = new JSONObject(saved);
            String d = o.optString("date");
            if (d.equals(todayIso()) || d.equals(prayerDayIso())) return o;
        } catch (Exception ignored) {
            // datos ilegibles: se usa el respaldo
        }
        return null;
    }

    static String todayIso() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(Calendar.getInstance().getTime());
    }

    /** Fecha del día de oración: antes de las 4:00 cuenta el día anterior. */
    static String prayerDayIso() {
        Calendar c = Calendar.getInstance();
        c.add(Calendar.HOUR_OF_DAY, -PRAYER_DAY_START_HOUR);
        return new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(c.getTime());
    }

    // ── Actualización diaria a las 4:00 ─────────────────────────────────────

    private PendingIntent dailyIntent(Context context) {
        Intent i = new Intent(context, getClass()).setAction(ACTION_DAILY);
        return PendingIntent.getBroadcast(context, 2, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Alarma inexacta poco después de las 4:00 (no necesita SCHEDULE_EXACT_ALARM). */
    private void scheduleDaily(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Calendar c = Calendar.getInstance();
        c.set(Calendar.HOUR_OF_DAY, PRAYER_DAY_START_HOUR);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 30);
        c.set(Calendar.MILLISECOND, 0);
        if (c.getTimeInMillis() <= System.currentTimeMillis()) c.add(Calendar.DAY_OF_YEAR, 1);
        am.set(AlarmManager.RTC, c.getTimeInMillis(), dailyIntent(context));
    }
}
