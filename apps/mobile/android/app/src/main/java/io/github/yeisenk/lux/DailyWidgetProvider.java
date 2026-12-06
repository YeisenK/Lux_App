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
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import java.io.InputStream;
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
    /** Altura máxima (px) del cuadro que se pinta en el widget: pequeño para no pasar del límite de RemoteViews. */
    private static final int IMAGE_MAX_PX = 220;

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

    private void render(Context context, AppWidgetManager manager, int[] ids) {
        Model m = model(context);
        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (!m.href.isEmpty()) {
            // La web (lib/native/init.ts) lee este enlace y abre esa ruta.
            open.setAction(Intent.ACTION_VIEW);
            open.setData(Uri.parse("io.github.yeisenk.lux://abrir?href=" + Uri.encode(m.href)));
        }
        PendingIntent pi = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Bitmap bmp = m.image.isEmpty() ? null : loadAsset(context, m.image);
        for (int id : ids) {
            RemoteViews rv = new RemoteViews(context.getPackageName(), layoutId());
            WidgetStyle st = WidgetStyle.forWidget(context, id);
            rv.setInt(R.id.widget_root, "setBackgroundResource", st.background);
            rv.setInt(R.id.widget_star, "setColorFilter", st.accent);
            rv.setTextColor(R.id.widget_label, st.accent);
            rv.setTextColor(R.id.widget_title, m.bodyMain ? st.muted : st.text);
            rv.setTextColor(R.id.widget_body, m.bodyMain ? st.text : st.muted);
            rv.setTextViewText(R.id.widget_label, m.label);
            rv.setTextViewText(R.id.widget_title, m.title);
            rv.setTextViewText(R.id.widget_body, m.body);
            if (bmp != null) {
                rv.setImageViewBitmap(R.id.widget_image, bmp);
                rv.setViewVisibility(R.id.widget_image, View.VISIBLE);
                rv.setContentDescription(R.id.widget_image, m.title);
            } else {
                rv.setViewVisibility(R.id.widget_image, View.GONE);
            }
            if (!m.action.isEmpty()) {
                rv.setTextViewText(R.id.widget_action, m.action);
                rv.setTextColor(R.id.widget_action, st.accent);
                rv.setViewVisibility(R.id.widget_action, View.VISIBLE);
                rv.setContentDescription(R.id.widget_action, m.action + ": " + m.title);
                rv.setOnClickPendingIntent(R.id.widget_action, pi);
            } else {
                rv.setViewVisibility(R.id.widget_action, View.GONE);
            }
            rv.setContentDescription(R.id.widget_root, m.label + ". " + m.title + ". " + m.body.replace('\n', ' '));
            rv.setOnClickPendingIntent(R.id.widget_root, pi);
            manager.updateAppWidget(id, rv);
        }
    }

    /** Lee un .webp de los assets web del APK (sin red) y lo reduce al tamaño del widget. */
    private static Bitmap loadAsset(Context context, String path) {
        if (!path.matches("/art/[a-z0-9._-]+\\.webp")) return null;
        String asset = "public" + path;
        try {
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            try (InputStream in = context.getAssets().open(asset)) {
                BitmapFactory.decodeStream(in, null, bounds);
            }
            if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null;
            int sample = 1;
            while (bounds.outHeight / (sample * 2) >= IMAGE_MAX_PX) sample *= 2;
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sample;
            Bitmap full;
            try (InputStream in = context.getAssets().open(asset)) {
                full = BitmapFactory.decodeStream(in, null, opts);
            }
            if (full == null) return null;
            if (full.getHeight() <= IMAGE_MAX_PX) return full;
            int w = Math.max(1, Math.round(full.getWidth() * (IMAGE_MAX_PX / (float) full.getHeight())));
            Bitmap scaled = Bitmap.createScaledBitmap(full, w, IMAGE_MAX_PX, true);
            if (scaled != full) full.recycle();
            return scaled;
        } catch (Exception e) {
            return null;
        }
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
