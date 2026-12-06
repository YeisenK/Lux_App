package io.github.yeisenk.lux;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.RectF;
import android.graphics.Shader;
import android.net.Uri;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import java.io.InputStream;

/**
 * Utilidades comunes de los widgets: tamaño real colocado (para elegir qué mostrar), enlaces que abre cada
 * parte, ajuste del texto al hueco y la imagen del santo (recorte, degradado hacia el fondo y esquinas redondas).
 */
final class WidgetUi {
    private WidgetUi() {}

    /** Por debajo de este ancho (dp) el widget es «compacto»: sin imagen y con texto más pequeño (≈ 2 celdas). */
    static final int COMPACT_WIDTH_DP = 170;
    /** Por encima de esta altura (dp) hay sitio de sobra: se muestran más líneas. */
    static final int TALL_HEIGHT_DP = 190;
    /** Padding vertical + cabecera (dp) que consumen todos los widgets. */
    static final int CHROME_DP = 28 + 20;

    static final class Size {
        final int w;
        final int h;
        final float fontScale;

        Size(int w, int h, float fontScale) {
            this.w = w;
            this.h = h;
            this.fontScale = fontScale;
        }

        boolean compact() { return w < COMPACT_WIDTH_DP; }
        boolean tall() { return h >= TALL_HEIGHT_DP; }
    }

    /** Tamaño (dp) con que el lanzador dibuja este widget ahora mismo; si no lo dice, el de 4×2 celdas. */
    static Size size(Context c, AppWidgetManager m, int id) {
        int w = 250;
        int h = 110;
        try {
            Bundle o = m.getAppWidgetOptions(id);
            boolean land = c.getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
            int ow = o.getInt(land ? AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH : AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
            int oh = o.getInt(land ? AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT : AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
            if (ow > 0) w = ow;
            if (oh > 0) h = oh;
        } catch (Exception ignored) {
            // sin opciones: tamaño por defecto
        }
        return new Size(w, h, Math.max(0.85f, c.getResources().getConfiguration().fontScale));
    }

    /** Toca → abre Lux (en la ruta de la web si se indica; la lee lib/native/init.ts). */
    static PendingIntent link(Context c, int code, String href) {
        Intent open = new Intent(c, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (href != null && !href.isEmpty()) {
            open.setAction(Intent.ACTION_VIEW);
            open.setData(Uri.parse("io.github.yeisenk.lux://abrir?href=" + Uri.encode(href)));
        }
        return PendingIntent.getActivity(c, code, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static int px(Context c, float dp) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, dp, c.getResources().getDisplayMetrics()));
    }

    /** Líneas de texto de {@code sp} que caben en {@code availDp}. */
    static int lines(float availDp, float sp, float lineHeight, Size s, int max) {
        int n = (int) Math.floor(availDp / (sp * s.fontScale * lineHeight));
        return Math.max(1, Math.min(max, n));
    }

    /** Cabecera, colores y estado «cargando» comunes. Devuelve el estilo aplicado. */
    static void paintChrome(RemoteViews rv, WidgetStyle st, boolean loading, boolean compact, int[] skeletonIds) {
        rv.setInt(R.id.widget_root, "setBackgroundResource", st.background);
        rv.setInt(R.id.widget_star, "setColorFilter", st.accent);
        rv.setTextColor(R.id.widget_label, st.accent);
        rv.setTextColor(R.id.widget_hint, st.muted);
        rv.setViewVisibility(R.id.widget_content, loading ? View.GONE : View.VISIBLE);
        rv.setViewVisibility(R.id.widget_skeleton, loading ? View.VISIBLE : View.GONE);
        rv.setViewVisibility(R.id.widget_hint, compact ? View.GONE : View.VISIBLE);
        for (int id : skeletonIds) rv.setInt(id, "setColorFilter", st.skeleton());
    }

    /** Tamaño de letra (sp) del versículo: el mayor que cabe entero en el hueco. {hueco: líneas, tamaño} */
    static int[] verseFit(int length, Size s) {
        float availW = s.w - 32;
        float availH = s.h - 32 - 20 - 6 - (s.h < 90 ? 0 : 18 + 6);
        int[] sizes = s.compact() ? new int[] { 16, 15, 14, 13, 12, 11 } : new int[] { 20, 19, 18, 17, 16, 15, 14, 13, 12, 11 };
        int fallback = sizes[sizes.length - 1];
        for (int sp : sizes) {
            float eff = sp * s.fontScale;
            float cpl = Math.max(8f, availW / (eff * 0.5f));
            double lines = Math.ceil(length / cpl) + 0.35;
            if (lines * eff * 1.12 * 1.2 <= availH) return new int[] { Math.max(1, (int) Math.floor(availH / (eff * 1.12 * 1.2))), sp };
        }
        return new int[] { Math.max(2, (int) Math.floor(availH / (fallback * s.fontScale * 1.12 * 1.2))), fallback };
    }

    // ── Imagen del santo ────────────────────────────────────────────────────

    /**
     * Cuadro del santo para el borde derecho del widget: recorte «cubrir» desplazado hacia arriba (donde suele
     * estar el rostro), degradado que lo funde con el fondo por la izquierda (así el texto se lee siempre) y
     * esquinas redondeadas del widget. Se lee del APK, sin red.
     */
    static Bitmap saintImage(Context c, String path, int wDp, int hDp) {
        if (!path.matches("/art/[a-z0-9._-]+\\.webp")) return null;
        float density = c.getResources().getDisplayMetrics().density;
        int wPx = Math.max(1, Math.round(wDp * density));
        int hPx = Math.max(1, Math.round(hDp * density));
        float cap = Math.max(wPx, hPx) > 900 ? 900f / Math.max(wPx, hPx) : 1f;
        wPx = Math.max(1, Math.round(wPx * cap));
        hPx = Math.max(1, Math.round(hPx * cap));
        try {
            Bitmap src = decode(c, "public" + path, wPx, hPx);
            if (src == null) return null;
            Bitmap out = Bitmap.createBitmap(wPx, hPx, Bitmap.Config.ARGB_8888);
            Canvas cv = new Canvas(out);
            float scale = Math.max(wPx / (float) src.getWidth(), hPx / (float) src.getHeight());
            Matrix m = new Matrix();
            m.postScale(scale, scale);
            m.postTranslate((wPx - src.getWidth() * scale) / 2f, -(src.getHeight() * scale - hPx) * 0.25f);
            Paint draw = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
            cv.drawBitmap(src, m, draw);
            src.recycle();

            // Funde el borde izquierdo con el fondo del widget (quita opacidad de izquierda a derecha).
            Paint fade = new Paint(Paint.ANTI_ALIAS_FLAG);
            fade.setShader(new LinearGradient(0, 0, wPx * 0.7f, 0,
                new int[] { 0xFF000000, 0xB0000000, 0x40000000, 0x00000000 }, new float[] { 0f, 0.3f, 0.6f, 1f }, Shader.TileMode.CLAMP));
            fade.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.DST_OUT));
            cv.drawRect(0, 0, wPx, hPx, fade);

            // Esquinas redondas (las del fondo del widget).
            float r = c.getResources().getDimension(R.dimen.lux_widget_radius) * cap;
            Paint mask = new Paint(Paint.ANTI_ALIAS_FLAG);
            mask.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.DST_IN));
            cv.drawRoundRect(new RectF(0, 0, wPx, hPx), r, r, mask);
            return out;
        } catch (Exception | OutOfMemoryError e) {
            return null;
        }
    }

    private static Bitmap decode(Context c, String asset, int minW, int minH) throws Exception {
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        try (InputStream in = c.getAssets().open(asset)) {
            BitmapFactory.decodeStream(in, null, bounds);
        }
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null;
        // El recorte «cubrir» necesita al menos minW × minH: solo se reduce mientras sobre.
        int sample = 1;
        while (bounds.outWidth / (sample * 2) >= minW && bounds.outHeight / (sample * 2) >= minH) sample *= 2;
        BitmapFactory.Options opts = new BitmapFactory.Options();
        opts.inSampleSize = sample;
        try (InputStream in = c.getAssets().open(asset)) {
            return BitmapFactory.decodeStream(in, null, opts);
        }
    }
}
