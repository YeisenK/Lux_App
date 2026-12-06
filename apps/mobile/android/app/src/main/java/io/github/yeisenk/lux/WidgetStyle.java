package io.github.yeisenk.lux;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * Estilos del widget «Versículo del día». Cada widget colocado guarda el suyo («style_<id>»);
 * si no tiene, usa el elegido en Ajustes de la app («style»), y si no, Negro (como el tema de la app).
 * Los ids coinciden con `WIDGET_STYLES` de apps/web/src/lib/native/widget.ts.
 */
final class WidgetStyle {
    final String id;
    final String label;
    final int background;
    final int accent;
    final int text;
    final int muted;

    private WidgetStyle(String id, String label, int background, int accent, int text, int muted) {
        this.id = id;
        this.label = label;
        this.background = background;
        this.accent = accent;
        this.text = text;
        this.muted = muted;
    }

    static final WidgetStyle[] ALL = {
        new WidgetStyle("negro", "Negro · plata", R.drawable.widget_bg_negro, 0xFFD6D6DA, 0xFFECECEE, 0xFF96969C),
        new WidgetStyle("noche", "Azul noche · dorado", R.drawable.widget_bg_noche, 0xFFE2B866, 0xFFF3EEE4, 0xFFA8A2B4),
        new WidgetStyle("grafito", "Grafito · bronce", R.drawable.widget_bg_grafito, 0xFFC8AA78, 0xFFEDE8E0, 0xFFA39C92),
        new WidgetStyle("claro", "Claro", R.drawable.widget_bg_claro, 0xFF8A6420, 0xFF1C1B22, 0xFF6B6878),
        new WidgetStyle("pergamino", "Pergamino", R.drawable.widget_bg_pergamino, 0xFF8A5A1E, 0xFF3B2F1E, 0xFF7A6A52),
        new WidgetStyle("translucido", "Translúcido", R.drawable.widget_bg_translucido, 0xFFE2B866, 0xFFFFFFFF, 0xFFE4E4E4),
        // Material You (Android 12+): colores del fondo de pantalla y claro/oscuro según el sistema (resolve()).
        new WidgetStyle("dinamico", "Dinámico", R.drawable.widget_bg_dinamico, 0xFFE2B866, 0xFFF3EEE4, 0xFFA8A2B4),
    };

    static final String KEY_DEFAULT = "style";

    /** Con el estilo dinámico, los colores salen de recursos que cambian con el fondo de pantalla y el modo oscuro. */
    WidgetStyle resolve(Context c) {
        if (!id.equals("dinamico")) return this;
        return new WidgetStyle(id, label, background,
            c.getColor(R.color.lux_dyn_accent), c.getColor(R.color.lux_dyn_text), c.getColor(R.color.lux_dyn_muted));
    }

    /** Color suave (misma tinta que el texto secundario) para las barras del estado «cargando». */
    int skeleton() {
        return (muted & 0x00FFFFFF) | 0x40000000;
    }

    /** Fondo del botón en píldora: el acento muy tenue. */
    int pill() {
        return (accent & 0x00FFFFFF) | 0x2E000000;
    }

    static WidgetStyle byId(String id) {
        for (WidgetStyle s : ALL) if (s.id.equals(id)) return s;
        return null;
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(VerseWidgetProvider.PREFS, Context.MODE_PRIVATE);
    }

    static WidgetStyle forWidget(Context c, int widgetId) {
        SharedPreferences p = prefs(c);
        WidgetStyle s = byId(p.getString("style_" + widgetId, ""));
        if (s == null) s = byId(p.getString(KEY_DEFAULT, ""));
        return (s != null ? s : ALL[0]).resolve(c);
    }

    static void setForWidget(Context c, int widgetId, String id) {
        prefs(c).edit().putString("style_" + widgetId, id).apply();
    }

    static void forget(Context c, int widgetId) {
        prefs(c).edit().remove("style_" + widgetId).apply();
    }

    /** Estilo elegido en la app: pasa a ser el de todos los widgets (se olvidan los elegidos uno a uno). */
    static void setDefault(Context c, String id, int[] widgetIds) {
        SharedPreferences.Editor e = prefs(c).edit().putString(KEY_DEFAULT, id);
        for (int w : widgetIds) e.remove("style_" + w);
        e.apply();
    }
}
